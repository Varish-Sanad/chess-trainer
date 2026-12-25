import type { MoveNode } from './moveTree'

export type Side = 'w' | 'b'

/** Filled in by the scheduler in Phase 3. */
export interface ReviewData {
  due: string
  intervalDays: number
  ease: number
  lapses: number
}

/** One trainable item. Openings and puzzles share this shape. */
export interface Exercise {
  id: string
  type: 'opening' | 'puzzle'
  name: string
  startFen: string
  /** The side the user plays. */
  side: Side
  /** First moves of the tree. On the user's turn siblings are accepted moves, otherwise replies. */
  moves: MoveNode[]
  review?: ReviewData
}
