import { Chess } from 'chess.js'
import type { Exercise, Side } from './exercise'
import type { MoveNode } from './moveTree'
import type { PgnGame } from './pgn'
import { COMPUTER } from './play'
import { positionKey, sideToMove } from './position'
import type { EngineLine } from './uci'

export type Verdict = 'opening' | 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

export interface Evaluation {
  /** White's chance of winning, from 0 to 100. */
  white: number
  /** Such as "+1.4", "-M3" or "1-0". */
  label: string
}

export interface ReviewedMove {
  san: string
  best: string
  /** Of the position after the move. */
  evaluation: Evaluation
  /** Winning chances the player gave away, in percentage points. */
  loss: number
  verdict: Verdict
  /** For mistakes: every move that would have been fine, best first. */
  accepted?: string[]
}

export interface GameReview {
  id: string
  white: string
  black: string
  /** The last named opening the game went through. */
  opening?: string
  reviewedAt: number
  startFen: string
  /** The side the user played. */
  side: Side
  start: Evaluation
  moves: ReviewedMove[]
}

/** Asks the engine for its best lines, best first. */
export type Analyze = (fen: string, effort: { lines: number; nodes: number }) => Promise<EngineLine[]>

const FIRST_LOOK = { lines: 1, nodes: 200_000 }
/** Mistakes get a longer look, which also finds other good moves to accept in practice. */
const SECOND_LOOK = { lines: 4, nodes: 600_000 }
/** A move this close to the best one, in percentage points, counts as equally good. */
const CLOSE_ENOUGH = 3

export async function reviewGame(
  game: PgnGame,
  analyze: Analyze,
  openings: ReadonlyMap<string, { name: string }>,
  onProgress: (done: number, total: number) => void,
): Promise<GameReview> {
  const sans = mainLine(game.moves)
  const positions = replay(game.startFen, sans)

  const looks: { evaluation: Evaluation; best: string }[] = []
  for (const { fen } of positions) {
    onProgress(looks.length, positions.length)
    looks.push(await evaluate(fen, analyze))
  }

  const keys = positions.map(({ fen }) => positionKey(fen))
  let inOpening = true
  const moves: ReviewedMove[] = []
  for (const [index, san] of sans.entries()) {
    const { fen } = positions[index]
    const before = looks[index]
    const { evaluation } = looks[index + 1]
    inOpening &&= openings.has(keys[index + 1])

    const loss = Math.max(0, chanceFor(fen, before.evaluation) - chanceFor(fen, evaluation))
    const move: ReviewedMove = {
      san,
      best: before.best,
      evaluation,
      loss: san === before.best ? 0 : loss,
      verdict: judge(san === before.best, loss, inOpening),
    }
    if (isMistake(move)) {
      const accepted = acceptedMoves(fen, await analyze(fen, SECOND_LOOK))
      if (accepted.includes(san)) move.verdict = 'good'
      else {
        move.accepted = accepted
        move.best = accepted[0]
      }
    }
    moves.push(move)
  }

  const reviewedAt = Date.now()
  return {
    id: `review-${reviewedAt}`,
    reviewedAt,
    opening: openings.get(keys.findLast((key) => openings.has(key)) ?? '')?.name,
    white: game.tags.White || 'White',
    black: game.tags.Black || 'Black',
    startFen: game.startFen,
    side: 'w',
    start: looks[0].evaluation,
    moves,
  }
}

async function evaluate(fen: string, analyze: Analyze) {
  const chess = new Chess(fen)
  if (chess.isCheckmate()) {
    const whiteWon = chess.turn() === 'b'
    return { evaluation: { white: whiteWon ? 100 : 0, label: whiteWon ? '1-0' : '0-1' }, best: '' }
  }
  if (chess.isStalemate() || chess.isInsufficientMaterial()) {
    return { evaluation: { white: 50, label: '½-½' }, best: '' }
  }
  const [line] = await analyze(fen, FIRST_LOOK)
  return {
    evaluation: toEvaluation(line.score, chess.turn()),
    best: chess.move(line.moves[0]).san,
  }
}

export function toEvaluation({ type, value }: EngineLine['score'], turn: Side): Evaluation {
  const sign = turn === 'w' ? 1 : -1
  if (type === 'mate') {
    const whiteMates = value * sign > 0
    return { white: whiteMates ? 100 : 0, label: `${whiteMates ? '' : '-'}M${Math.abs(value)}` }
  }
  const pawns = (value * sign) / 100
  return {
    white: winChance(value * sign),
    label: `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`.replace(/^[+-]0\.0$/, '0.0'),
  }
}

/** A logistic curve fitted by Lichess to how real games ended at each engine score. */
function winChance(centipawns: number): number {
  return 100 / (1 + Math.exp(-0.00368208 * centipawns))
}

function chanceFor(fen: string, { white }: Evaluation): number {
  return sideToMove(fen) === 'w' ? white : 100 - white
}

function judge(isBest: boolean, loss: number, inOpening: boolean): Verdict {
  if (inOpening && loss < 5) return 'opening'
  if (isBest) return 'best'
  if (loss >= 15) return 'blunder'
  if (loss >= 10) return 'mistake'
  if (loss >= 5) return 'inaccuracy'
  return 'good'
}

export function isMistake({ verdict }: ReviewedMove): boolean {
  return verdict === 'mistake' || verdict === 'blunder'
}

function acceptedMoves(fen: string, lines: EngineLine[]): string[] {
  const chance = (line: EngineLine) => chanceFor(fen, toEvaluation(line.score, sideToMove(fen)))
  const sans = lines
    .filter((line) => chance(line) >= chance(lines[0]) - CLOSE_ENOUGH)
    .map((line) => new Chess(fen).move(line.moves[0]).san)
  // A search that stops partway through a depth can list a move under two ranks.
  return [...new Set(sans)]
}

export function mainLine(moves: MoveNode[]): string[] {
  const sans = []
  for (let node = moves[0]; node; node = node.children[0]) sans.push(node.san)
  return sans
}

export interface ReplayedPosition {
  fen: string
  /** The move that led here. */
  lastMove: { from: string; to: string } | null
}

/** Every position of a game. The first is the start, so move `i` leads to position `i + 1`. */
export function replay(startFen: string, sans: string[]): ReplayedPosition[] {
  const positions: ReplayedPosition[] = [{ fen: startFen, lastMove: null }]
  for (const san of sans) {
    const { after, from, to } = new Chess(positions[positions.length - 1].fen).move(san)
    positions.push({ fen: after, lastMove: { from, to } })
  }
  return positions
}

export interface SideSummary {
  /** Out of 100, or null without any moves. */
  accuracy: number | null
  blunders: number
  mistakes: number
  inaccuracies: number
}

export function summarize({ startFen, moves }: GameReview, side: Side): SideSummary {
  const first = sideToMove(startFen)
  const own = moves.filter((_, index) => (index % 2 === 0) === (first === side))
  const count = (verdict: Verdict) => own.filter((move) => move.verdict === verdict).length
  const total = own.reduce((sum, move) => sum + moveAccuracy(move.loss), 0)
  return {
    accuracy: own.length > 0 ? Math.round(total / own.length) : null,
    blunders: count('blunder'),
    mistakes: count('mistake'),
    inaccuracies: count('inaccuracy'),
  }
}

/** Falls quickly at first, so a few small losses matter less than one large one. */
function moveAccuracy(loss: number): number {
  return Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669))
}

export interface PracticeItem {
  id: string
  exercise: Exercise
  /** Shown after solving. */
  summary: string
}

/** The user's mistakes as puzzles: the opponent's previous move is played, then you improve. */
export function practiceItems(review: GameReview): PracticeItem[] {
  const positions = replay(review.startFen, review.moves.map((move) => move.san))
  const name = review.side === 'w' ? review.black : review.white
  const opponent = name === COMPUTER ? 'the computer' : name
  return review.moves.flatMap((move, index) => {
    if (!isMistake(move) || !move.accepted) return []
    if (sideToMove(positions[index].fen) !== review.side) return []

    const answers: MoveNode[] = move.accepted.map((san) => ({ san, children: [] }))
    const previous = index > 0 ? review.moves[index - 1] : null
    const id = `${review.id}-${index}`
    return {
      id,
      summary: `Against ${opponent} you played ${moveNumber(positions[index].fen)} ${move.san}.`,
      exercise: {
        id,
        type: 'puzzle' as const,
        name: `Your ${move.verdict}`,
        startFen: positions[previous ? index - 1 : index].fen,
        side: review.side,
        moves: previous ? [{ san: previous.san, children: answers }] : answers,
      },
    }
  })
}

export function gameTitle({ white, black }: GameReview): string {
  return `${white} vs ${black}`
}

/** "14." for White and "14…" for Black, given the position before the move. */
export function moveNumber(fen: string): string {
  return `${fen.split(' ')[5]}${sideToMove(fen) === 'w' ? '.' : '…'}`
}

/** The side of whichever player the user already played as in an earlier review. */
export function guessSide(white: string, black: string, earlier: GameReview[]): Side {
  const own = earlier.map((review) => (review.side === 'w' ? review.white : review.black))
  return own.includes(black) && !own.includes(white) ? 'b' : 'w'
}
