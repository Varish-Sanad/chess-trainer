import type { Exercise } from '../core/exercise'
import type { ComputerGame } from '../core/play'
import type { PuzzleFilter } from '../core/puzzles'
import type { GameReview } from '../core/review'

const EXERCISES_KEY = 'chess-trainer.exercises'
const LAST_KEY = 'chess-trainer.lastExercise'
const SOLVED_KEYS = {
  puzzles: 'chess-trainer.solvedPuzzles',
  mistakes: 'chess-trainer.solvedMistakes',
}
const REVIEWS_KEY = 'chess-trainer.reviews'
const GAME_KEY = 'chess-trainer.game'
const FILTER_KEY = 'chess-trainer.puzzleFilter'

export function loadExercises(): Exercise[] {
  return readArray<Exercise>(EXERCISES_KEY)
}

export function saveExercises(exercises: Exercise[]): boolean {
  return write(EXERCISES_KEY, exercises)
}

/** The opening trained most recently, offered again on the home page. */
export function loadLastExercise(): Exercise | null {
  return read(LAST_KEY) as Exercise | null
}

export function saveLastExercise(exercise: Exercise | null): boolean {
  return write(LAST_KEY, exercise)
}

export function loadSolved(kind: keyof typeof SOLVED_KEYS): Set<string> {
  return new Set(readArray<string>(SOLVED_KEYS[kind]))
}

export function saveSolved(
  kind: keyof typeof SOLVED_KEYS,
  solved: ReadonlySet<string>,
): boolean {
  return write(SOLVED_KEYS[kind], [...solved])
}

export function loadReviews(): GameReview[] {
  return readArray<GameReview>(REVIEWS_KEY)
}

export function saveReviews(reviews: GameReview[]): boolean {
  return write(REVIEWS_KEY, reviews)
}

/** The game against the computer, kept so it can be resumed. */
export function loadGame(): ComputerGame | null {
  return read(GAME_KEY) as ComputerGame | null
}

export function saveGame(game: ComputerGame | null): boolean {
  return write(GAME_KEY, game)
}

export function loadPuzzleFilter(): Partial<PuzzleFilter> {
  const saved = read(FILTER_KEY)
  return saved && typeof saved === 'object' ? saved : {}
}

export function savePuzzleFilter(filter: PuzzleFilter): boolean {
  return write(FILTER_KEY, filter)
}

function readArray<T>(key: string): T[] {
  const saved = read(key)
  return Array.isArray(saved) ? saved : []
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

/** Returns false when the browser refuses, usually because storage is full. */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
