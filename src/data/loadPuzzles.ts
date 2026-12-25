import type { Puzzle } from '../core/puzzles'

type Row = [id: string, fen: string, moves: string, rating: number, themes: string[]]

/** Loaded only when the puzzle screen is opened. */
export async function loadPuzzles(): Promise<Puzzle[]> {
  const { default: rows } = await import('./puzzles.json')
  return (rows as Row[]).map(([id, fen, moves, rating, themes]) => ({
    id,
    fen,
    moves,
    rating,
    themes,
  }))
}
