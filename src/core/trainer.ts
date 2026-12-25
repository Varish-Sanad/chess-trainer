import { Chess, type Move, type Square } from 'chess.js'
import type { Exercise } from './exercise'
import { buildBook, type Book, type BookMove } from './moveTree'
import { positionKey, sideToMove } from './position'

export const MISSES_BEFORE_HINT = 2
export const MISSES_BEFORE_ANSWER = 4

export interface MoveInput {
  from: string
  to: string
  /** 'q', 'r', 'b' or 'n' when a pawn reaches the last rank. */
  promotion?: string
}

/** Immutable snapshot of a training run. Every action returns a new one. */
export interface TrainerState {
  exercise: Exercise
  book: Book
  fen: string
  history: BookMove[]
  /** Every position of this run in order, the current one last. */
  positions: string[]
  /** Wrong attempts at the current move. */
  misses: number
  lastMove: MoveInput | null
  /** How often each reply was played, kept across restarts so the variations rotate. */
  replyCounts: Record<string, number>
}

export type Phase = 'user' | 'opponent' | 'done'

export type Attempt =
  | { result: 'illegal'; state: TrainerState }
  | { result: 'needsPromotion'; state: TrainerState }
  | { result: 'correct'; state: TrainerState }
  /** `wrongFen` is the position after the mistake, so the UI can show it before undoing. */
  | { result: 'wrong'; state: TrainerState; wrongFen: string }

export interface Hint {
  from: Square
  /** Only revealed after further misses. */
  to: Square | null
  text: string
}

const PIECE_NAMES = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
} as const

export function startTrainer(exercise: Exercise): TrainerState {
  return freshRun(exercise, buildBook(exercise.startFen, exercise.moves, exercise.side), {})
}

/** Back to the start, remembering which replies were already seen. */
export function restart(state: TrainerState): TrainerState {
  return freshRun(state.exercise, state.book, state.replyCounts)
}

function freshRun(
  exercise: Exercise,
  book: Book,
  replyCounts: Record<string, number>,
): TrainerState {
  return {
    exercise,
    book,
    fen: exercise.startFen,
    history: [],
    positions: [positionKey(exercise.startFen)],
    misses: 0,
    lastMove: null,
    replyCounts,
  }
}

export function getPhase(state: TrainerState): Phase {
  const current = state.positions[state.positions.length - 1]
  // Lines that return to an earlier position would otherwise go round forever.
  const repeated = state.positions.indexOf(current) < state.positions.length - 1
  if (repeated || continuations(state).length === 0) return 'done'
  return sideToMove(state.fen) === state.exercise.side ? 'user' : 'opponent'
}

export function legalTargets(fen: string, from: string): string[] {
  return new Chess(fen)
    .moves({ square: from as Square, verbose: true })
    .map((move) => move.to)
}

export function tryMove(state: TrainerState, input: MoveInput): Attempt {
  if (getPhase(state) !== 'user') return { result: 'illegal', state }

  const candidates = new Chess(state.fen)
    .moves({ square: input.from as Square, verbose: true })
    .filter((move) => move.to === input.to)
  if (candidates.length === 0) return { result: 'illegal', state }

  // Only a promotion has several moves between the same two squares.
  const played = candidates.find((move) => move.promotion === input.promotion)
  if (!played) return { result: 'needsPromotion', state }

  if (isAccepted(state, played)) return { result: 'correct', state: advance(state, played) }
  return {
    result: 'wrong',
    state: { ...state, misses: state.misses + 1 },
    wrongFen: played.after,
  }
}

/** Plays the reply seen least often so far; ties go to the main line. */
export function playReply(state: TrainerState): TrainerState {
  if (getPhase(state) !== 'opponent') return state
  const key = positionKey(state.fen)
  const count = (move: BookMove) => state.replyCounts[replyId(key, move)] ?? 0
  const reply = continuations(state).reduce((best, move) =>
    count(move) < count(best) ? move : best,
  )
  return {
    ...advance(state, new Chess(state.fen).move(reply.san)),
    replyCounts: { ...state.replyCounts, [replyId(key, reply)]: count(reply) + 1 },
  }
}

export function getHint(state: TrainerState): Hint | null {
  if (state.misses < MISSES_BEFORE_HINT || getPhase(state) !== 'user') return null
  const { from, to, piece, san } = new Chess(state.fen).move(continuations(state)[0].san)
  if (state.misses >= MISSES_BEFORE_ANSWER) {
    return { from, to, text: `The move is ${san}.` }
  }
  return { from, to: null, text: `Look at the ${PIECE_NAMES[piece]} on ${from}.` }
}

/** How many different opponent replies this exercise has, and how many have come up. */
export function replyCoverage(state: TrainerState): { seen: number; total: number } {
  let seen = 0
  let total = 0
  for (const [key, moves] of state.book) {
    if (sideToMove(key) === state.exercise.side) continue
    total += moves.length
    seen += moves.filter((move) => state.replyCounts[replyId(key, move)]).length
  }
  return { seen, total }
}

function continuations(state: TrainerState): BookMove[] {
  return state.book.get(positionKey(state.fen)) ?? []
}

/**
 * Accepts the listed moves, any checkmate when a listed move also mates, and any other
 * move order that lands in a known position.
 */
function isAccepted(state: TrainerState, move: Move): boolean {
  const listed = continuations(state)
  if (listed.some((known) => known.san === move.san)) return true
  if (isMate(move) && listed.some(isMate)) return true
  const key = positionKey(move.after)
  return state.book.has(key) && !state.positions.includes(key)
}

function advance(state: TrainerState, move: Move): TrainerState {
  const note = continuations(state).find((known) => known.san === move.san)?.note
  return {
    ...state,
    fen: move.after,
    history: [...state.history, { san: move.san, note }],
    positions: [...state.positions, positionKey(move.after)],
    misses: 0,
    lastMove: { from: move.from, to: move.to },
  }
}

function isMate({ san }: BookMove): boolean {
  return san.endsWith('#')
}

function replyId(key: string, move: BookMove): string {
  return `${key} ${move.san}`
}
