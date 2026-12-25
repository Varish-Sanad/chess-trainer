import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import rows from '../data/openings.json'
import { importPgn } from './importPgn'
import { findOpening, searchOpenings } from './openings'
import { positionKey } from './position'

const openings = rows.map(([eco, name, pgn, key]) => ({ eco, name, pgn, key }))
const byPosition = new Map(openings.map((opening) => [opening.key, opening]))
const names = (query: string) => searchOpenings(openings, query).map((opening) => opening.name)

describe('searchOpenings', () => {
  it('puts the plain opening before its variations', () => {
    expect(names('italian game')[0]).toBe('Italian Game')
    expect(names('sicilian')[0]).toBe('Sicilian Defense')
  })

  it('matches words in any order, ignoring accents and punctuation', () => {
    expect(names('najdorf sicilian')[0]).toContain('Najdorf')
    expect(names('grunfeld').length).toBeGreaterThan(0)
    expect(names('kings gambit').length).toBeGreaterThan(0)
  })

  it('finds ECO codes and handles no match', () => {
    expect(searchOpenings(openings, 'b90').every((opening) => opening.eco === 'B90')).toBe(true)
    expect(names('zzzz')).toEqual([])
    expect(names('  ')).toEqual([])
  })
})

describe('searching by moves', () => {
  it('finds openings that start with the typed moves', () => {
    expect(names('e4 c5')[0]).toBe('Sicilian Defense')
    expect(names('1. e4 c5')[0]).toBe('Sicilian Defense')
    expect(names('1.E4 E5 2.nf3 nc6 3.bb5')[0]).toBe('Ruy Lopez')
  })

  it('needs the moves in order from the start', () => {
    expect(names('c5 e4')).toEqual([])
  })
})

describe('findOpening', () => {
  function positionsAfter(...moves: string[]) {
    const chess = new Chess()
    return moves.map((move) => positionKey(chess.move(move).after))
  }

  it('recognizes an opening reached by another move order', () => {
    const usual = findOpening(byPosition, positionsAfter('d4', 'd5', 'c4', 'e6'))
    const transposed = findOpening(byPosition, positionsAfter('c4', 'e6', 'd4', 'd5'))
    expect(usual?.name).toContain('Queen')
    expect(transposed).toBe(usual)
  })

  it('falls back to the last named position', () => {
    const moves = positionsAfter('e4', 'c5', 'a3', 'h6', 'h3', 'a6', 'g3')
    expect(findOpening(byPosition, moves)?.name).toContain('Sicilian Defense')
    expect(findOpening(byPosition, [])).toBeUndefined()
  })
})

describe('importPgn', () => {
  it('names exercises from the tags or the given name', () => {
    const pgn = '[Event "?"]\n[White "Ann"]\n[Black "Bo"]\n1. e4 e5 *\n[ChapterName "Main"]\n1. d4 d5 *'
    expect(importPgn(pgn, 'w').map((exercise) => exercise.name)).toEqual(['Ann vs Bo', 'Main'])
    expect(importPgn(pgn, 'w', 'Mine').map((exercise) => exercise.name)).toEqual(['Mine 1', 'Mine 2'])
  })

  it('rejects text without moves for the chosen side', () => {
    expect(() => importPgn('hello [', 'w')).toThrow()
    expect(() => importPgn('', 'w')).toThrow('No moves found')
    expect(() => importPgn('1. e4', 'b')).toThrow('has no moves for Black')
  })
})
