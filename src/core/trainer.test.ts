import { Chess, DEFAULT_POSITION } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { italianGame } from '../data/italian'
import type { Exercise, Side } from './exercise'
import { parsePgn } from './pgn'
import {
  getHint,
  getPhase,
  legalTargets,
  playReply,
  replyCoverage,
  restart,
  startTrainer,
  tryMove,
  type TrainerState,
} from './trainer'

const e4 = { from: 'e2', to: 'e4' }
const d4 = { from: 'd2', to: 'd4' }

function exercise(pgn: string, side: Side = 'w'): Exercise {
  const [game] = parsePgn(pgn)
  return { id: 'test', type: 'opening', name: 'Test', side, ...game }
}

/** Plays the user's moves in order, letting the opponent reply after each one. */
function run(state: TrainerState, ...sans: string[]): TrainerState {
  if (getPhase(state) === 'opponent') state = playReply(state)
  for (const san of sans) {
    const { from, to } = new Chess(state.fen).move(san)
    const attempt = tryMove(state, { from, to })
    expect(attempt.result, san).toBe('correct')
    state = playReply(attempt.state)
  }
  return state
}

const played = (state: TrainerState) => state.history.map((move) => move.san).join(' ')

function miss(state: TrainerState, times: number): TrainerState {
  for (let i = 0; i < times; i++) state = tryMove(state, d4).state
  return state
}

describe('tryMove', () => {
  it('advances on the expected move and hands over to the opponent', () => {
    const { result, state } = tryMove(startTrainer(italianGame), e4)
    expect(result).toBe('correct')
    expect(played(state)).toBe('e4')
    expect(state.lastMove).toEqual(e4)
    expect(getPhase(state)).toBe('opponent')
  })

  it('keeps the position on a legal but wrong move and counts a miss', () => {
    const start = startTrainer(italianGame)
    const attempt = tryMove(start, d4)
    expect(attempt.result).toBe('wrong')
    expect(attempt.state).toEqual({ ...start, misses: 1 })
    if (attempt.result === 'wrong') expect(attempt.wrongFen).not.toBe(start.fen)
  })

  it('rejects illegal moves without counting a miss', () => {
    const start = startTrainer(italianGame)
    const attempt = tryMove(start, { from: 'e2', to: 'e5' })
    expect(attempt).toEqual({ result: 'illegal', state: start })
  })

  it('ignores input while the opponent is to move', () => {
    const { state } = tryMove(startTrainer(italianGame), e4)
    expect(tryMove(state, { from: 'e7', to: 'e5' }).result).toBe('illegal')
  })

  it('accepts every variation on the user’s turn', () => {
    const start = startTrainer(exercise('1. e4 (1. d4 d5) e5'))
    expect(played(run(start, 'e4'))).toBe('e4 e5')
    expect(played(run(start, 'd4'))).toBe('d4 d5')
  })

  it('treats a move marked as a mistake as wrong', () => {
    const start = startTrainer(exercise('1. e4 (1. d4? d5) e5'))
    expect(tryMove(start, d4).result).toBe('wrong')
  })

  it('asks for the promotion piece, then checks it', () => {
    const start = startTrainer(exercise('[FEN "8/P6k/8/8/8/8/8/K7 w - - 0 1"]\n1. a8=N'))
    const a8 = { from: 'a7', to: 'a8' }
    expect(tryMove(start, a8)).toEqual({ result: 'needsPromotion', state: start })
    expect(tryMove(start, { ...a8, promotion: 'q' }).result).toBe('wrong')
    const { result, state } = tryMove(start, { ...a8, promotion: 'n' })
    expect(result).toBe('correct')
    expect(getPhase(state)).toBe('done')
  })

  it('accepts any checkmate where the solution mates', () => {
    const fen = '6k1/5ppp/8/8/8/8/8/RR4K1 w - - 0 1'
    const mate = startTrainer(exercise(`[FEN "${fen}"]\n1. Ra8#`))
    const other = tryMove(mate, { from: 'b1', to: 'b8' })
    expect(other.result).toBe('correct')
    expect(getPhase(other.state)).toBe('done')
    expect(tryMove(mate, { from: 'b1', to: 'b7' }).result).toBe('wrong')
  })
})

describe('playReply', () => {
  it('plays the opponent move and returns the turn', () => {
    const state = playReply(tryMove(startTrainer(italianGame), e4).state)
    expect(state.lastMove).toEqual({ from: 'e7', to: 'e5' })
    expect(getPhase(state)).toBe('user')
  })

  it('does nothing on the user’s turn', () => {
    const start = startTrainer(italianGame)
    expect(playReply(start)).toBe(start)
  })

  it('opens the game when the user plays Black', () => {
    const start = startTrainer({ ...italianGame, side: 'b' })
    expect(getPhase(start)).toBe('opponent')
    expect(getPhase(playReply(start))).toBe('user')
  })

  it('rotates through the replies across restarts, main line first', () => {
    let state = startTrainer(exercise('1. e4 e5 (1... c5) (1... e6) 2. Nf3'))
    const replies = []
    for (let i = 0; i < 4; i++) {
      state = run(restart(state), 'e4')
      replies.push(state.history[1].san)
    }
    expect(replies).toEqual(['e5', 'c5', 'e6', 'e5'])
    expect(replyCoverage(state)).toEqual({ seen: 3, total: 3 })
  })
})

describe('transpositions', () => {
  it('continues into the main line when a variation joins it', () => {
    const first = run(startTrainer(italianGame), 'e4', 'Nf3', 'Bc4', 'c3', 'd3', 'O-O')
    expect(getPhase(first)).toBe('done')
    const second = run(restart(first), 'e4', 'Nf3', 'Bc4', 'd3', 'c3', 'O-O')
    expect(played(second)).toBe('e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O')
    expect(getPhase(second)).toBe('done')
  })

  it('accepts an unlisted move that reaches a known position', () => {
    // After 1. Nf3 d5 only 2. g3 is listed, but 2. d4 is reached through 1. d4 d5 2. Nf3.
    const start = startTrainer(exercise('1. d4 (1. Nf3 d5 2. g3) d5 2. Nf3 Nf6 3. c4'))
    expect(played(run(start, 'Nf3', 'd4', 'c4'))).toBe('Nf3 d5 d4 Nf6 c4')
  })

  it('ends the run when a position repeats', () => {
    const state = run(startTrainer(exercise('1. Nf3 Nf6 2. Ng1 Ng8')), 'Nf3', 'Ng1')
    expect(getPhase(state)).toBe('done')
  })
})

describe('getHint', () => {
  it('appears after two misses, then reveals the move after four', () => {
    const start = startTrainer(italianGame)
    expect(getHint(miss(start, 1))).toBeNull()
    expect(getHint(miss(start, 2))).toMatchObject({ from: 'e2', to: null })
    expect(getHint(miss(start, 4))).toMatchObject({ from: 'e2', to: 'e4' })
  })

  it('resets once the right move is found', () => {
    const { state } = tryMove(miss(startTrainer(italianGame), 3), e4)
    expect(state.misses).toBe(0)
    expect(getHint(playReply(state))).toBeNull()
  })
})

it('lists legal targets for a square', () => {
  expect(legalTargets(DEFAULT_POSITION, 'g1').sort()).toEqual(['f3', 'h3'])
  expect(legalTargets(DEFAULT_POSITION, 'e4')).toEqual([])
})
