import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import rows from '../data/puzzles.json'
import { filterPuzzles, groupThemes, pickPuzzle, puzzleExercise, themeLabel, type Puzzle } from './puzzles'
import { getPhase, playReply, startTrainer, tryMove } from './trainer'

const puzzles = rows.map(([id, fen, moves, rating, themes]) => ({
  id, fen, moves, rating, themes,
})) as Puzzle[]
const any = { minRating: 0, maxRating: 4000, theme: '' }

describe('puzzleExercise', () => {
  it('gives the user the side that did not move first', () => {
    const exercise = puzzleExercise(puzzles[0])
    const start = startTrainer(exercise)
    expect(exercise.side).not.toBe(new Chess(puzzles[0].fen).turn())
    expect(getPhase(start)).toBe('opponent')
    expect(getPhase(playReply(start))).toBe('user')
  })

  it('can be solved to the end by playing the given moves', () => {
    // Every 20th puzzle keeps the test fast; the download script checks them all.
    for (const puzzle of puzzles.filter((_, index) => index % 20 === 0)) {
      let state = startTrainer(puzzleExercise(puzzle))
      for (const uci of puzzle.moves.split(' ')) {
        const move = { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }
        state = getPhase(state) === 'user' ? tryMove(state, move).state : playReply(state)
        expect(state.misses, puzzle.id).toBe(0)
      }
      expect(getPhase(state), puzzle.id).toBe('done')
      expect(state.history).toHaveLength(puzzle.moves.split(' ').length)
    }
  })
})

describe('filterPuzzles', () => {
  it('filters by rating and theme together', () => {
    const found = filterPuzzles(puzzles, { minRating: 1200, maxRating: 1300, theme: 'fork' })
    expect(found.length).toBeGreaterThan(0)
    for (const { rating, themes } of found) {
      expect(rating).toBeGreaterThanOrEqual(1200)
      expect(rating).toBeLessThanOrEqual(1300)
      expect(themes).toContain('fork')
    }
  })

  it('keeps everything when nothing is restricted', () => {
    expect(filterPuzzles(puzzles, any)).toHaveLength(puzzles.length)
  })
})

describe('pickPuzzle', () => {
  const [a, b, c] = puzzles

  it('prefers unsolved puzzles and skips the current one', () => {
    expect(pickPuzzle([a, b, c], new Set([b.id]), a.id)).toBe(c)
  })

  it('falls back to solved puzzles, and to nothing when there is no other', () => {
    expect(pickPuzzle([a, b], new Set([a.id, b.id]), a.id)).toBe(b)
    expect(pickPuzzle([a], new Set(), a.id)).toBeUndefined()
    expect(pickPuzzle([], new Set())).toBeUndefined()
  })
})

it('turns theme names into labels', () => {
  expect(themeLabel('mateIn2')).toBe('Mate in 2')
  expect(themeLabel('enPassant')).toBe('En passant')
  expect(themeLabel('fork')).toBe('Fork')
  expect(themeLabel('attackingF2F7')).toBe('Attacking f2 or f7')
})

describe('groupThemes', () => {
  it('sorts themes into sections and leaves out empty ones', () => {
    const themes = ['rookEndgame', 'mateIn2', 'hookMate', 'pin', 'mate', 'fork', 'brandNew']
    expect(groupThemes(themes)).toEqual([
      { title: 'Basic tactics', themes: ['fork', 'pin'] },
      { title: 'Checkmate', themes: ['mate', 'mateIn2'] },
      { title: 'Mating patterns', themes: ['hookMate'] },
      { title: 'Endgame types', themes: ['rookEndgame'] },
      { title: 'Other', themes: ['brandNew'] },
    ])
  })

  it('places every theme in the data exactly once, none of them under Other', () => {
    const all = [...new Set(puzzles.flatMap((puzzle) => puzzle.themes))]
    const groups = groupThemes(all)
    expect(groups.flatMap((group) => group.themes).sort()).toEqual(all.sort())
    expect(groups.map((group) => group.title)).not.toContain('Other')
  })
})
