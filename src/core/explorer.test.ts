import { describe, expect, it } from 'vitest'
import rows from '../data/openings.json'
import {
  buildExplorer,
  choiceAt,
  countLines,
  formatMoves,
  nodeAt,
  openingAhead,
  openingPath,
  trainingMoves,
} from './explorer'
import type { MoveNode } from './moveTree'

const line = (name: string, pgn: string) => ({ eco: 'A00', name, pgn, key: pgn })
const root = buildExplorer([
  line('King Pawn', '1. e4'),
  line('Sicilian', '1. e4 c5'),
  line('Open Sicilian', '1. e4 c5 2. Nf3 d6 3. d4'),
  line('Closed Sicilian', '1. e4 c5 2. Nc3'),
  line('Alapin', '1. e4 c5 2. Nf3 e6'),
  line('French', '1. e4 e6 2. d4'),
  line('French, Steinitz', '1. e4 e6 2. d4 d5'),
  line('Caro-Kann', '1. e4 c6'),
  line('Alekhine', '1. e4 Nf6'),
  line('Queen Pawn', '1. d4 d5'),
])
const sans = (moves: MoveNode[]) => moves.map((move) => move.san)

it('follows a game up to its last named opening', () => {
  expect(openingPath(root, ['e4', 'c5', 'Nf3', 'd6', 'h4'])).toEqual(['e4', 'c5'])
  expect(openingPath(root, ['e4', 'c5', 'Nf3', 'e6', 'h4'])).toEqual(['e4', 'c5', 'Nf3', 'e6'])
  expect(openingPath(root, ['h4'])).toEqual([])
})

describe('buildExplorer', () => {
  it('merges openings and lists moves with the most named lines first', () => {
    expect(root.children.map((node) => [node.san, node.lines])).toEqual([['e4', 9], ['d4', 1]])
    expect(nodeAt(root, ['e4'])?.children.map((node) => node.san)).toEqual(['c5', 'e6', 'c6', 'Nf6'])
    expect(nodeAt(root, ['e4', 'c5'])?.opening?.name).toBe('Sicilian')
    expect(nodeAt(root, ['a3'])).toBeUndefined()
  })

  it('names an unnamed move after the nearest opening ahead', () => {
    expect(openingAhead(nodeAt(root, ['d4'])!)?.name).toBe('Queen Pawn')
  })
})

describe('choices', () => {
  const e4 = nodeAt(root, ['e4'])!

  it('defaults to one move for the user and three for the opponent', () => {
    expect(choiceAt(e4, ['e4'], {}, 'w')).toEqual(['c5', 'e6', 'c6'])
    expect(choiceAt(e4, ['e4'], {}, 'b')).toEqual(['c5'])
  })

  it('uses the picked moves instead, including none', () => {
    expect(choiceAt(e4, ['e4'], { e4: ['Nf6'] }, 'w')).toEqual(['Nf6'])
    expect(choiceAt(e4, ['e4'], { e4: [] }, 'w')).toEqual([])
  })
})

describe('trainingMoves', () => {
  it('plays only the picked replies and the picked answer to each', () => {
    const choices = { e4: ['c5', 'e6'], 'e4 c5': ['Nc3'] }
    const [e4] = trainingMoves(root, ['e4'], choices, 'w')
    expect(sans(e4.children)).toEqual(['c5', 'e6'])
    expect(sans(e4.children[0].children)).toEqual(['Nc3'])
    expect(countLines([e4])).toBe(2)
  })

  it('follows the path exactly, even past replies that are not picked', () => {
    const [e4] = trainingMoves(root, ['e4', 'Nf6'], { e4: ['c5'] }, 'w')
    expect(sans(e4.children)).toEqual(['Nf6'])
  })
})

it('writes moves with numbers', () => {
  expect(formatMoves(['e4', 'c5', 'Nf3'])).toBe('1. e4 c5 2. Nf3')
  expect(formatMoves([])).toBe('')
})

it('keeps the default training tree of the real data to a sensible size', () => {
  const real = buildExplorer(rows.map(([eco, name, pgn, key]) => ({ eco, name, pgn, key })))
  for (const side of ['w', 'b'] as const) {
    const lines = countLines(trainingMoves(real, [], {}, side))
    expect(lines).toBeGreaterThan(20)
    expect(lines).toBeLessThan(400)
  }
})
