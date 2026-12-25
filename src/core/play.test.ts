import { DEFAULT_POSITION } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { outcomeOf, playMove, takeBack, toPgnGame, type ComputerGame } from './play'
import { mainLine } from './review'

const game = (moves: string, extra: Partial<ComputerGame> = {}): ComputerGame => ({
  startFen: DEFAULT_POSITION,
  moves: moves.split(' ').filter(Boolean),
  side: 'w',
  level: 0,
  ...extra,
})

describe('playMove', () => {
  it('adds legal moves and refuses others', () => {
    expect(playMove(game('e4'), { from: 'e7', to: 'e5' })).toMatchObject({
      result: 'played',
      game: { moves: ['e4', 'e5'] },
    })
    expect(playMove(game('e4'), { from: 'e7', to: 'e4' }).result).toBe('illegal')
  })

  it('asks for the promotion piece', () => {
    const start = game('', { startFen: '7k/P7/8/8/8/8/8/K7 w - - 0 1' })
    expect(playMove(start, { from: 'a7', to: 'a8' }).result).toBe('needsPromotion')
    expect(playMove(start, { from: 'a7', to: 'a8', promotion: 'q' })).toMatchObject({
      game: { moves: ['a8=Q+'] },
    })
  })
})

describe('outcomeOf', () => {
  it('knows how games end', () => {
    expect(outcomeOf(game('e4 e5'))).toBeNull()
    expect(outcomeOf(game('f3 e5 g4 Qh4#'))).toEqual({ winner: 'b', reason: 'Checkmate' })
    expect(outcomeOf(game('e4', { resigned: true }))?.winner).toBe('b')
    expect(outcomeOf(game('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8'))).toEqual({
      winner: null,
      reason: 'Same position three times',
    })
  })
})

describe('takeBack', () => {
  it('returns to your previous turn', () => {
    expect(takeBack(game('e4 e5 Nf3 Nc6'))?.moves).toEqual(['e4', 'e5'])
    expect(takeBack(game('f3 e5 g4 Qh4#'))?.moves).toEqual(['f3', 'e5'])
    expect(takeBack(game('e4 e5', { resigned: true }))).toMatchObject({ moves: [], resigned: false })
  })

  it('has nothing to take back before your first move', () => {
    expect(takeBack(game(''))).toBeNull()
    expect(takeBack(game('e4', { side: 'b' }))).toBeNull()
  })
})

it('turns into a game that can be reviewed', () => {
  const { tags, moves } = toPgnGame(game('e4 e5 Nf3', { side: 'b' }))
  expect(tags).toEqual({ White: 'Computer', Black: 'You' })
  expect(mainLine(moves)).toEqual(['e4', 'e5', 'Nf3'])
})
