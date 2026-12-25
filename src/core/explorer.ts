import type { Side } from './exercise'
import type { MoveNode } from './moveTree'
import { splitMoves, type Opening } from './openings'

/** A move in the tree made of every named opening. */
export interface ExplorerNode {
  san: string
  /** How many named openings pass through this move. A rough stand-in for popularity. */
  lines: number
  /** Set when an opening ends exactly here. */
  opening?: Opening
  /** Most named lines first. */
  children: ExplorerNode[]
}

/**
 * The moves picked at each place, keyed by the moves leading there. The user has one move
 * per place, the opponent any number. Places without an entry use `defaultChoice`.
 */
export type Choices = Record<string, string[]>

const DEFAULT_REPLIES = 3

export function buildExplorer(openings: Opening[]): ExplorerNode {
  const root: ExplorerNode = { san: '', lines: openings.length, children: [] }
  for (const opening of openings) {
    let node = root
    for (const san of splitMoves(opening.pgn)) {
      let child = node.children.find((other) => other.san === san)
      if (!child) {
        child = { san, lines: 0, children: [] }
        node.children.push(child)
      }
      child.lines++
      node = child
    }
    node.opening ??= opening
  }
  sortByLines(root)
  return root
}

function sortByLines(node: ExplorerNode) {
  node.children.sort((a, b) => b.lines - a.lines)
  node.children.forEach(sortByLines)
}

export function nodeAt(root: ExplorerNode, path: string[]): ExplorerNode | undefined {
  let node: ExplorerNode | undefined = root
  for (const san of path) node = node?.children.find((child) => child.san === san)
  return node
}

/** The start of a game, up to the last move that completes a named opening. */
export function openingPath(root: ExplorerNode, sans: string[]): string[] {
  let node = root
  let length = 0
  for (const [index, san] of sans.entries()) {
    const child = node.children.find((other) => other.san === san)
    if (!child) break
    if (child.opening) length = index + 1
    node = child
  }
  return sans.slice(0, length)
}

export function isUserTurn(path: string[], side: Side): boolean {
  return (path.length % 2 === 0) === (side === 'w')
}

export function choiceAt(
  node: ExplorerNode,
  path: string[],
  choices: Choices,
  side: Side,
): string[] {
  return choices[path.join(' ')] ?? defaultChoice(node, isUserTurn(path, side))
}

function defaultChoice(node: ExplorerNode, userTurn: boolean): string[] {
  return node.children.slice(0, userTurn ? 1 : DEFAULT_REPLIES).map((child) => child.san)
}

/** The tree to train: the moves of `path`, then every picked move after it. */
export function trainingMoves(
  root: ExplorerNode,
  path: string[],
  choices: Choices,
  side: Side,
): MoveNode[] {
  function visit(node: ExplorerNode, played: string[]): MoveNode[] {
    const picked =
      played.length < path.length ? [path[played.length]] : choiceAt(node, played, choices, side)
    return node.children
      .filter((child) => picked.includes(child.san))
      .map((child) => ({ san: child.san, children: visit(child, [...played, child.san]) }))
  }
  return visit(root, [])
}

export function countLines(moves: MoveNode[]): number {
  return moves.reduce((total, move) => total + (countLines(move.children) || 1), 0)
}

/** The opening a move belongs to: the one named here, or else the nearest one ahead. */
export function openingAhead(node: ExplorerNode): Opening | undefined {
  let level = [node]
  while (level.length > 0) {
    const named = level.find((candidate) => candidate.opening)
    if (named) return named.opening
    level = level.flatMap((candidate) => candidate.children)
  }
  return undefined
}

/** ["e4", "c5", "Nf3"] becomes "1. e4 c5 2. Nf3". */
export function formatMoves(moves: string[]): string {
  return moves.map((san, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${san}` : san)).join(' ')
}
