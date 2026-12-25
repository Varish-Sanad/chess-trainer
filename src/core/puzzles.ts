import { Chess } from 'chess.js'
import type { Exercise } from './exercise'
import type { MoveNode } from './moveTree'

export interface Puzzle {
  id: string
  /** The position before the opponent's opening move. */
  fen: string
  /** UCI moves separated by spaces. The first one is the opponent's. */
  moves: string
  rating: number
  themes: string[]
}

export interface PuzzleFilter {
  minRating: number
  maxRating: number
  /** Empty for any theme. */
  theme: string
}

export function filterPuzzles(puzzles: Puzzle[], filter: PuzzleFilter): Puzzle[] {
  return puzzles.filter(
    ({ rating, themes }) =>
      rating >= filter.minRating &&
      rating <= filter.maxRating &&
      (!filter.theme || themes.includes(filter.theme)),
  )
}

/** The rating range of the data, rounded outward to hundreds. */
export function ratingBounds(puzzles: Puzzle[]): { min: number; max: number } {
  const ratings = puzzles.map((puzzle) => puzzle.rating)
  return {
    min: Math.floor(Math.min(...ratings) / 100) * 100,
    max: Math.ceil(Math.max(...ratings) / 100) * 100,
  }
}

/** The saved filter, unless the puzzle data has since changed to another range. */
export function startingFilter(
  { min, max }: { min: number; max: number },
  { minRating = min, maxRating = max, theme = '' }: Partial<PuzzleFilter>,
): PuzzleFilter {
  const fits = minRating >= min && maxRating <= max && minRating < maxRating
  return fits ? { minRating, maxRating, theme } : { minRating: min, maxRating: max, theme }
}

/** A random puzzle, preferring unsolved ones and never repeating `currentId` right away. */
export function pickPuzzle<T extends { id: string }>(
  puzzles: T[],
  solved: ReadonlySet<string>,
  currentId?: string,
): T | undefined {
  const others = puzzles.filter((puzzle) => puzzle.id !== currentId)
  const unsolved = others.filter((puzzle) => !solved.has(puzzle.id))
  const pool = unsolved.length > 0 ? unsolved : others
  return pool[Math.floor(Math.random() * pool.length)]
}

export function puzzleExercise(puzzle: Puzzle): Exercise {
  const chess = new Chess(puzzle.fen)
  const opponent = chess.turn()
  const moves: MoveNode[] = []
  let siblings = moves
  for (const uci of puzzle.moves.split(' ')) {
    const node: MoveNode = { san: chess.move(uci).san, children: [] }
    siblings.push(node)
    siblings = node.children
  }
  return {
    id: puzzle.id,
    type: 'puzzle',
    name: `Puzzle ${puzzle.rating}`,
    startFen: new Chess(puzzle.fen).fen(),
    side: opponent === 'w' ? 'b' : 'w',
    moves,
  }
}

const SPECIAL_LABELS: Record<string, string> = {
  mate: 'Checkmate',
  attackingF2F7: 'Attacking f2 or f7',
  xRayAttack: 'X-ray attack',
  morphysMate: 'Morphy’s mate',
  pillsburysMate: 'Pillsbury’s mate',
}

/** "mateIn2" becomes "Mate in 2". */
export function themeLabel(theme: string): string {
  if (theme in SPECIAL_LABELS) return SPECIAL_LABELS[theme]
  const words = theme.replace(/([A-Z]|\d+)/g, ' $1').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export interface ThemeGroup {
  title: string
  themes: string[]
}

const THEME_GROUPS: ThemeGroup[] = [
  {
    title: 'Basic tactics',
    themes: [
      'fork', 'pin', 'skewer', 'hangingPiece', 'trappedPiece', 'capturingDefender',
      'discoveredAttack', 'discoveredCheck', 'doubleCheck',
    ],
  },
  {
    title: 'Advanced tactics',
    themes: [
      'sacrifice', 'deflection', 'attraction', 'clearance', 'interference', 'intermezzo',
      'xRayAttack', 'quietMove', 'defensiveMove', 'zugzwang', 'collinearMove',
    ],
  },
  { title: 'Checkmate', themes: ['mate', 'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'mateIn5'] },
  { title: 'Mating patterns', themes: [] },
  {
    title: 'Attacking the king',
    themes: ['kingsideAttack', 'queensideAttack', 'exposedKing', 'attackingF2F7'],
  },
  {
    title: 'Pawns and special moves',
    themes: ['advancedPawn', 'promotion', 'underPromotion', 'enPassant', 'castling'],
  },
  { title: 'Game phase', themes: ['opening', 'middlegame', 'endgame'] },
  { title: 'Endgame types', themes: [] },
  { title: 'Other', themes: [] },
]

/** Sorts themes into sections. Empty sections are left out. */
export function groupThemes(themes: string[]): ThemeGroup[] {
  return THEME_GROUPS.map(({ title, themes: order }) => ({
    title,
    themes: themes
      .filter((theme) => groupTitle(theme) === title)
      .sort((a, b) => order.indexOf(a) - order.indexOf(b) || a.localeCompare(b)),
  })).filter((group) => group.themes.length > 0)
}

function groupTitle(theme: string): string {
  const listed = THEME_GROUPS.find((group) => group.themes.includes(theme))
  if (listed) return listed.title
  if (theme.endsWith('Mate')) return 'Mating patterns'
  if (theme.endsWith('Endgame')) return 'Endgame types'
  return 'Other'
}
