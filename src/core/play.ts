import { Chess } from 'chess.js'
import type { Side } from './exercise'
import type { MoveNode } from './moveTree'
import type { PgnGame } from './pgn'
import type { MoveInput } from './trainer'

/** The computer's name in the games it plays. */
export const COMPUTER = 'Computer'

/** `skill` and `depth` are Stockfish settings: how often it errs and how far it looks ahead. */
export const LEVELS = [
  { name: 'Beginner', skill: 0, depth: 1 },
  { name: 'Casual', skill: 3, depth: 3 },
  { name: 'Club player', skill: 8, depth: 6 },
  { name: 'Strong', skill: 14, depth: 10 },
  { name: 'Full strength', skill: 20, depth: 16 },
]

/** A game against the computer. */
export interface ComputerGame {
  startFen: string
  moves: string[]
  side: Side
  /** Index into `LEVELS`. */
  level: number
  resigned?: boolean
}

/** The whole game, because repetition can't be seen from the last position alone. */
export function replayGame({ startFen, moves }: ComputerGame): Chess {
  const chess = new Chess(startFen)
  for (const san of moves) chess.move(san)
  return chess
}

export type PlayResult =
  | { result: 'played'; game: ComputerGame }
  | { result: 'illegal' }
  | { result: 'needsPromotion' }

export function playMove(game: ComputerGame, { from, to, promotion }: MoveInput): PlayResult {
  const chess = replayGame(game)
  const legal = chess.moves({ verbose: true }).filter((move) => move.from === from && move.to === to)
  if (legal.length === 0) return { result: 'illegal' }
  if (legal[0].promotion && !promotion) return { result: 'needsPromotion' }
  const { san } = chess.move({ from, to, promotion })
  return { result: 'played', game: { ...game, moves: [...game.moves, san] } }
}

export interface Outcome {
  winner: Side | null
  reason: string
}

/** Null while the game is still going. */
export function outcomeOf(game: ComputerGame): Outcome | null {
  const opponent = game.side === 'w' ? 'b' : 'w'
  if (game.resigned) return { winner: opponent, reason: 'You resigned' }
  const chess = replayGame(game)
  if (chess.isCheckmate()) return { winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'Checkmate' }
  if (chess.isStalemate()) return { winner: null, reason: 'Stalemate' }
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'Same position three times' }
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'Not enough pieces to win' }
  if (chess.isDraw()) return { winner: null, reason: 'Fifty moves without progress' }
  return null
}

/** Takes back to your previous turn. Null when there is no earlier one. */
export function takeBack(game: ComputerGame): ComputerGame | null {
  const yourTurn = replayGame(game).turn() === game.side
  const length = game.moves.length - (yourTurn ? 2 : 1)
  return length < 0 ? null : { ...game, moves: game.moves.slice(0, length), resigned: false }
}

export function toPgnGame({ startFen, moves, side }: ComputerGame): PgnGame {
  const nodes = moves.reduceRight<MoveNode[]>((children, san) => [{ san, children }], [])
  return {
    tags: side === 'w' ? { White: 'You', Black: COMPUTER } : { White: COMPUTER, Black: 'You' },
    startFen,
    moves: nodes,
  }
}
