import { Chess } from 'chess.js'
import type { Side } from './exercise'
import { positionKey, sideToMove } from './position'

/** A move and everything that can follow it. The first child is the main line. */
export interface MoveNode {
  san: string
  note?: string
  /** Annotated as a mistake (? or ??) in the source. */
  bad?: boolean
  children: MoveNode[]
}

export interface BookMove {
  san: string
  note?: string
}

/**
 * The tree folded by position: every way of reaching a position shares one list of
 * continuations, main line first. Final positions map to an empty list.
 */
export type Book = Map<string, BookMove[]>

/** Returns the child playing `san`, adding it if it is new, so repeated moves merge. */
export function addMove(siblings: MoveNode[], san: string): MoveNode {
  const existing = siblings.find((node) => node.san === san)
  if (existing) return existing
  const node: MoveNode = { san, children: [] }
  siblings.push(node)
  return node
}

/**
 * Moves marked bad are left out when the user would play them, along with what follows.
 * The opponent's bad moves stay, because punishing them is worth practicing.
 */
export function buildBook(startFen: string, moves: MoveNode[], side: Side): Book {
  const book: Book = new Map()

  function visit(fen: string, nodes: MoveNode[]) {
    const key = positionKey(fen)
    const continuations = book.get(key) ?? []
    book.set(key, continuations)

    for (const node of nodes) {
      if (node.bad && sideToMove(fen) === side) continue
      const known = continuations.find((move) => move.san === node.san)
      if (!known) continuations.push({ san: node.san, note: node.note })
      else known.note ??= node.note
      visit(new Chess(fen).move(node.san).after, node.children)
    }
  }

  visit(startFen, moves)
  return book
}
