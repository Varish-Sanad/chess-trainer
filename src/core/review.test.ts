import { Chess, DEFAULT_POSITION } from 'chess.js'
import { describe, expect, it, vi } from 'vitest'
import { parsePgn } from './pgn'
import { positionKey } from './position'
import {
  guessSide,
  practiceItems,
  replay,
  reviewGame,
  summarize,
  toEvaluation,
  type Analyze,
  type GameReview,
} from './review'
import { getPhase, playReply, startTrainer, tryMove } from './trainer'
import { parseInfo, type EngineLine } from './uci'

const none = new Map<string, { name: string }>()
const cp = (value: number, ...moves: string[]): EngineLine => ({ score: { type: 'cp', value }, moves })

/** An engine that knows a few positions, keyed by the moves played, and calls the rest equal. */
function fakeEngine(known: Record<string, EngineLine[]>): Analyze {
  const byFen = new Map(
    Object.entries(known).map(([line, answer]) => {
      const chess = new Chess()
      for (const san of line.split(' ').filter(Boolean)) chess.move(san)
      return [chess.fen(), answer]
    }),
  )
  return async (fen, { lines }) => {
    const [move] = new Chess(fen).moves({ verbose: true })
    return (byFen.get(fen) ?? [cp(0, move.lan)]).slice(0, lines)
  }
}

// 2. Qh5 is fine, 2...Ke7 allows mate, and 3. Qxe5# delivers it.
const FOOLISH = '[White "Ann"]\n[Black "Bo"]\n1. e4 e5 2. Qh5 Ke7 3. Qxe5#'
const engine = fakeEngine({
  'e4 e5 Qh5': [cp(0, 'b8c6'), cp(-10, 'd7d6'), cp(-12, 'b8c6'), cp(-400, 'g7g6')],
  'e4 e5 Qh5 Ke7': [{ score: { type: 'mate', value: 1 }, moves: ['h5e5'] }],
})
const review = (analyze: Analyze = engine) =>
  reviewGame(parsePgn(FOOLISH)[0], analyze, none, () => {})

describe('parseInfo', () => {
  it('reads scores, rank and moves', () => {
    expect(
      parseInfo('info depth 18 seldepth 23 multipv 2 score cp -19 nodes 250 time 3 pv g8f6 d2d3'),
    ).toEqual({ rank: 2, line: cp(-19, 'g8f6', 'd2d3') })
    expect(parseInfo('info depth 5 score mate -3 nodes 9 pv a7a8q')?.line.score).toEqual({
      type: 'mate',
      value: -3,
    })
  })

  it('skips bounds and other messages', () => {
    expect(parseInfo('info depth 17 multipv 1 score cp -17 upperbound nodes 5 pv g8f6')).toBeNull()
    expect(parseInfo('info string hello')).toBeNull()
    expect(parseInfo('bestmove e2e4')).toBeNull()
  })
})

describe('toEvaluation', () => {
  it('always describes the position from White’s point of view', () => {
    expect(toEvaluation({ type: 'cp', value: 140 }, 'w').label).toBe('+1.4')
    expect(toEvaluation({ type: 'cp', value: 140 }, 'b').label).toBe('-1.4')
    expect(toEvaluation({ type: 'cp', value: 140 }, 'b').white).toBeLessThan(50)
    expect(toEvaluation({ type: 'mate', value: 3 }, 'b')).toEqual({ white: 0, label: '-M3' })
    expect(toEvaluation({ type: 'cp', value: -2 }, 'w').label).toBe('0.0')
  })
})

describe('reviewGame', () => {
  it('finds the blunder and the moves that were fine instead', async () => {
    const { moves, white, black } = await review()
    expect([white, black]).toEqual(['Ann', 'Bo'])
    expect(moves[3]).toMatchObject({ san: 'Ke7', verdict: 'blunder', best: 'Nc6' })
    expect(moves[3].accepted).toEqual(['Nc6', 'd6'])
    expect(moves[4]).toMatchObject({ san: 'Qxe5#', verdict: 'best', evaluation: { label: '1-0' } })
  })

  it('withdraws a mistake when a longer look finds the move fine', async () => {
    const changesItsMind: Analyze = async (fen, effort) =>
      effort.lines > 1 ? [cp(0, 'b8c6'), cp(-5, 'e8e7')] : engine(fen, effort)
    expect((await review(changesItsMind)).moves[3].verdict).toBe('good')
  })

  it('marks named opening moves until the game leaves them', async () => {
    const known = new Map(
      replay(DEFAULT_POSITION, ['e4', 'e5']).map(({ fen }, ply) => [positionKey(fen), { name: `Ply ${ply}` }]),
    )
    const { moves, opening } = await reviewGame(parsePgn(FOOLISH)[0], engine, known, () => {})
    expect(moves.slice(0, 3).map((move) => move.verdict)).toEqual(['opening', 'opening', 'good'])
    expect(opening).toBe('Ply 2')
  })

  it('reports progress for every position', async () => {
    const onProgress = vi.fn()
    await reviewGame(parsePgn(FOOLISH)[0], engine, none, onProgress)
    expect(onProgress).toHaveBeenCalledTimes(6)
    expect(onProgress).toHaveBeenLastCalledWith(5, 6)
  })
})

it('summarizes each side', async () => {
  const result = await review()
  expect(summarize(result, 'w')).toMatchObject({ accuracy: 100, blunders: 0 })
  expect(summarize(result, 'b')).toMatchObject({ blunders: 1 })
  expect(summarize(result, 'b').accuracy).toBeLessThan(70)
})

describe('practiceItems', () => {
  it('replays the opponent’s move, then accepts any of the good answers', async () => {
    const asBlack: GameReview = { ...(await review()), side: 'b' }
    const [item, ...rest] = practiceItems(asBlack)
    expect(rest).toEqual([])
    expect(item.summary).toBe('Against Ann you played 2… Ke7.')

    const state = playReply(startTrainer(item.exercise))
    expect(state.history[0].san).toBe('Qh5')
    expect(tryMove(state, { from: 'e8', to: 'e7' }).result).toBe('wrong')
    const solved = tryMove(state, { from: 'd7', to: 'd6' })
    expect(solved.result).toBe('correct')
    expect(getPhase(solved.state)).toBe('done')
  })

  it('leaves out the opponent’s mistakes', async () => {
    expect(practiceItems({ ...(await review()), side: 'w' })).toEqual([])
  })
})

it('guesses the side from the name used before', () => {
  const earlier = [{ white: 'Me', black: 'Bo', side: 'w' }] as GameReview[]
  expect(guessSide('Cy', 'Me', earlier)).toBe('b')
  expect(guessSide('Me', 'Cy', earlier)).toBe('w')
  expect(guessSide('Cy', 'Di', earlier)).toBe('w')
})
