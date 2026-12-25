import { Chess, DEFAULT_POSITION } from 'chess.js'
import { addMove, type MoveNode } from './moveTree'

export interface PgnGame {
  tags: Record<string, string>
  startFen: string
  moves: MoveNode[]
}

type Token =
  | { type: 'tag'; name: string; value: string }
  | { type: 'comment'; text: string }
  | { type: 'open' | 'close' | 'result' }
  | { type: 'nag'; code: number }
  | { type: 'move'; text: string }

/** A place in the tree. New moves are appended to `children`. */
interface Cursor {
  fen: string
  children: MoveNode[]
  /** The move that led here and the place before it. Null at the start of the game. */
  previous: { node: MoveNode; cursor: Cursor } | null
}

const TOKEN = new RegExp(
  [
    String.raw`(?<skip>\s+|\d+\.+|\.+|\d+(?=\s))`,
    String.raw`\[\s*(?<tag>\w+)\s+"(?<value>(?:[^"\\]|\\.)*)"\s*\]`,
    String.raw`\{(?<braced>[^}]*)\}`,
    String.raw`;(?<line>[^\n]*)`,
    String.raw`(?<open>\()`,
    String.raw`(?<close>\))`,
    String.raw`(?<result>1-0|0-1|1/2-1/2|\*)`,
    String.raw`\$(?<nag>\d+)`,
    String.raw`(?<glyph>[!?]+)`,
    String.raw`(?<move>[^\s(){}\[\];$!?]+)`,
  ].join('|'),
  'y',
)

const GLYPH_CODES: Record<string, number> = { '?': 2, '??': 4 }
const BAD_CODES = [2, 4]

/** Parses every game in the text, keeping variations and comments. */
export function parsePgn(text: string): PgnGame[] {
  const games: PgnGame[] = []
  let tags: Record<string, string> = {}
  let body: Token[] = []

  function finishGame() {
    if (body.length > 0) games.push(buildGame(tags, body, games.length + 1))
    tags = {}
    body = []
  }

  let depth = 0
  for (const token of tokenize(text)) {
    if (token.type === 'tag') {
      // Tags after moves belong to the next game: the result marker is often missing.
      if (body.length > 0) finishGame()
      tags[token.name] = token.value
      depth = 0
    } else if (token.type === 'result') {
      if (depth === 0) finishGame()
    } else {
      if (token.type === 'open') depth++
      if (token.type === 'close') depth--
      body.push(token)
    }
  }
  finishGame()

  return games.filter((game) => game.moves.length > 0)
}

function tokenize(text: string): Token[] {
  const source = text.replace(/^\uFEFF/, '').replace(/^%.*$/gm, '')
  const tokens: Token[] = []
  TOKEN.lastIndex = 0

  while (TOKEN.lastIndex < source.length) {
    const start = TOKEN.lastIndex
    const groups = TOKEN.exec(source)?.groups
    if (!groups) {
      throw new Error(`Can’t read the PGN near “${source.slice(start, start + 20).trim()}”.`)
    }
    if (groups.tag) {
      tokens.push({ type: 'tag', name: groups.tag, value: groups.value.replace(/\\(.)/g, '$1') })
    } else if (groups.braced !== undefined || groups.line !== undefined) {
      tokens.push({ type: 'comment', text: cleanComment(groups.braced ?? groups.line) })
    } else if (groups.open) tokens.push({ type: 'open' })
    else if (groups.close) tokens.push({ type: 'close' })
    else if (groups.result) tokens.push({ type: 'result' })
    else if (groups.nag) tokens.push({ type: 'nag', code: Number(groups.nag) })
    else if (groups.glyph) tokens.push({ type: 'nag', code: GLYPH_CODES[groups.glyph] ?? 0 })
    else if (groups.move) tokens.push({ type: 'move', text: groups.move })
  }
  return tokens
}

/** Drops embedded commands such as [%clk 0:05:00] and [%cal Ge2e4]. */
function cleanComment(text: string): string {
  return text.replace(/\[%[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()
}

function buildGame(tags: Record<string, string>, tokens: Token[], gameNumber: number): PgnGame {
  const fail = (reason: string) => new Error(`Game ${gameNumber}: ${reason}`)

  let startFen: string
  try {
    startFen = new Chess(tags.FEN ?? DEFAULT_POSITION).fen()
  } catch {
    throw fail('the starting position is not valid.')
  }

  const moves: MoveNode[] = []
  let cursor: Cursor = { fen: startFen, children: moves, previous: null }
  /** Where to return to when each open variation closes. */
  const stack: Cursor[] = []
  /** A comment ahead of a line's first move describes the move that follows. */
  let leadingComment = ''
  let atLineStart = true

  for (const token of tokens) {
    if (token.type === 'move') {
      const san = readMove(cursor.fen, token.text)
      if (!san) throw fail(`“${token.text}” is not a legal move${describe(cursor)}.`)
      const node = addMove(cursor.children, san.san)
      cursor = { fen: san.after, children: node.children, previous: { node, cursor } }
      if (leadingComment) addNote(node, leadingComment)
      leadingComment = ''
      atLineStart = false
    } else if (token.type === 'open') {
      // A variation replaces the last move, so it starts from the place before that move.
      if (!cursor.previous) throw fail('a variation starts before any move.')
      stack.push(cursor)
      cursor = cursor.previous.cursor
      atLineStart = true
    } else if (token.type === 'close') {
      const resumed = stack.pop()
      if (!resumed) throw fail('there is a “)” without a matching “(”.')
      cursor = resumed
      leadingComment = ''
      atLineStart = false
    } else if (token.type === 'comment') {
      if (atLineStart) leadingComment = `${leadingComment} ${token.text}`.trim()
      else if (cursor.previous) addNote(cursor.previous.node, token.text)
    } else if (token.type === 'nag' && !atLineStart && cursor.previous) {
      if (BAD_CODES.includes(token.code)) cursor.previous.node.bad = true
    }
  }
  if (stack.length > 0) throw fail('a variation is never closed with “)”.')

  return { tags, startFen, moves }
}

function readMove(fen: string, text: string): { san: string; after: string } | null {
  const san = text.replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O')
  // chess.js plays "--" as a null move, which can't be trained.
  if (san.startsWith('--')) return null
  try {
    return new Chess(fen).move(san)
  } catch {
    return null
  }
}

function describe({ previous }: Cursor): string {
  return previous ? ` after ${previous.node.san}` : ' in the starting position'
}

function addNote(node: MoveNode, text: string) {
  if (text) node.note = node.note ? `${node.note} ${text}` : text
}
