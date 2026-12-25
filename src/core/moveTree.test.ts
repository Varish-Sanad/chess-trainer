import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import type { Side } from './exercise'
import { buildBook } from './moveTree'
import { parsePgn } from './pgn'
import { positionKey } from './position'

function bookFrom(pgn: string, side: Side = 'w') {
  const [game] = parsePgn(pgn)
  return buildBook(game.startFen, game.moves, side)
}

function keyAfter(...moves: string[]) {
  const chess = new Chess()
  for (const move of moves) chess.move(move)
  return positionKey(chess.fen())
}

describe('positionKey', () => {
  it('ignores move order and move counters', () => {
    expect(keyAfter('Nf3', 'Nf6', 'd4', 'd5')).toBe(keyAfter('d4', 'd5', 'Nf3', 'Nf6'))
  })

  it('separates positions with different castling rights or side to move', () => {
    expect(keyAfter('e4', 'e5', 'Ke2', 'Ke7', 'Ke1', 'Ke8')).not.toBe(keyAfter('e4', 'e5'))
    expect(keyAfter('e3', 'e5', 'e4')).not.toBe(keyAfter('e4', 'e5'))
  })
})

describe('buildBook', () => {
  it('lists continuations with the main line first', () => {
    const book = bookFrom('1. e4 e5 (1... c5) (1... e6) 2. Nf3')
    expect(book.get(keyAfter('e4'))?.map((move) => move.san)).toEqual(['e5', 'c5', 'e6'])
    expect(book.get(keyAfter('e4', 'c5'))).toEqual([])
  })

  it('shares continuations between transposing lines', () => {
    const book = bookFrom('1. d4 Nf6 (1... e6 2. c4 Nf6) 2. c4 e6 3. Nc3 {Develop}')
    expect(keyAfter('d4', 'e6', 'c4', 'Nf6')).toBe(keyAfter('d4', 'Nf6', 'c4', 'e6'))
    expect(book.get(keyAfter('d4', 'e6', 'c4', 'Nf6'))).toEqual([{ san: 'Nc3', note: 'Develop' }])
  })

  it('drops the user’s bad moves but keeps the opponent’s', () => {
    const pgn = '1. e4 (1. g4? d5) f6? 2. d4'
    const asWhite = bookFrom(pgn, 'w')
    expect(asWhite.get(keyAfter())?.map((move) => move.san)).toEqual(['e4'])
    expect(asWhite.has(keyAfter('g4', 'd5'))).toBe(false)
    expect(asWhite.get(keyAfter('e4'))?.map((move) => move.san)).toEqual(['f6'])
    expect(bookFrom(pgn, 'b').get(keyAfter('e4'))).toEqual([])
  })
})
