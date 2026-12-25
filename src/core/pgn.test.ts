import { describe, expect, it } from 'vitest'
import type { MoveNode } from './moveTree'
import { parsePgn } from './pgn'

/** Compact form: "e4(e5(Nf3) c5)" */
function show(nodes: MoveNode[]): string {
  return nodes.map((n) => n.san + (n.children.length ? `(${show(n.children)})` : '')).join(' ')
}
const tree = (pgn: string) => show(parsePgn(pgn)[0].moves)

describe('parsePgn', () => {
  it('reads a plain line', () => {
    expect(tree('1. e4 e5 2.Nf3 *')).toBe('e4(e5(Nf3))')
  })

  it('attaches a variation beside the move it replaces', () => {
    expect(tree('1. e4 e5 (1... c5 2. Nf3) 2. Nc3')).toBe('e4(e5(Nc3) c5(Nf3))')
  })

  it('handles nested and consecutive variations', () => {
    expect(tree('1. e4 e5 (1... c5 2. Nf3 (2. Nc3 Nc6) 2... d6) (1... e6 2. d4) 2. Nf3')).toBe(
      'e4(e5(Nf3) c5(Nf3(d6) Nc3(Nc6)) e6(d4))',
    )
  })

  it('allows alternatives to the first move', () => {
    expect(tree('1. e4 (1. d4 d5) e5')).toBe('e4(e5) d4(d5)')
  })

  it('merges a variation that repeats an existing move', () => {
    expect(tree('1. e4 e5 (1... e5 2. Nc3) 2. Nf3')).toBe('e4(e5(Nc3 Nf3))')
  })

  it('keeps comments, without embedded commands', () => {
    const [game] = parsePgn('{Start here} 1. e4 {[%clk 0:05:00] King pawn} e5 ; symmetrical\n 2. Nf3')
    const e4 = game.moves[0]
    expect(e4.note).toBe('Start here King pawn')
    expect(e4.children[0].note).toBe('symmetrical')
    expect(e4.children[0].children[0].note).toBeUndefined()
  })

  it('attaches a comment after a variation to the move before it', () => {
    const [game] = parsePgn('1. e4 e5 (1... c5) {Main reply} 2. Nf3')
    expect(game.moves[0].children[0].note).toBe('Main reply')
  })

  it('marks mistakes from glyphs and numeric codes', () => {
    const [game] = parsePgn('1. e4 (1. f3?) (1. g4 $4) (1. d4!?) e5')
    expect(game.moves.map((move) => Boolean(move.bad))).toEqual([false, true, true, false])
  })

  it('normalizes castling written with zeros', () => {
    expect(tree('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. 0-0')).toContain('Bc5(O-O)')
  })

  it('splits games, with or without a result', () => {
    const games = parsePgn('[Event "A"]\n1. e4 e5 1-0\n[Event "B \\"x\\""]\n1. d4\n\n[Event "C"]\n1. c4 *')
    expect(games.map((game) => [game.tags.Event, show(game.moves)])).toEqual([
      ['A', 'e4(e5)'],
      ['B "x"', 'd4'],
      ['C', 'c4'],
    ])
  })

  it('starts from a FEN tag', () => {
    const [game] = parsePgn('[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]\n1. e4 Kd7')
    expect(show(game.moves)).toBe('e4(Kd7)')
  })

  it('returns nothing for text without moves', () => {
    expect(parsePgn('')).toEqual([])
    expect(parsePgn('[Event "Empty"]\n*')).toEqual([])
  })

  it.each([
    ['1. e4 e5 2. Ke3', 'Game 1: “Ke3” is not a legal move after e5.'],
    ['1. e4 -- 2. d4', 'Game 1: “--” is not a legal move after e4.'],
    ['1. e4 (1. d4', 'Game 1: a variation is never closed with “)”.'],
    ['1. e4 )', 'Game 1: there is a “)” without a matching “(”.'],
    ['(1. e4)', 'Game 1: a variation starts before any move.'],
    ['[FEN "nonsense"]\n1. e4', 'Game 1: the starting position is not valid.'],
    ['1. e4 {oops', 'Can’t read the PGN near “{oops”.'],
  ])('explains what is wrong with %j', (pgn, message) => {
    expect(() => parsePgn(pgn)).toThrow(message)
  })
})
