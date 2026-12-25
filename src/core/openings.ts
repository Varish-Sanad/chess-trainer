export interface Opening {
  eco: string
  name: string
  pgn: string
  /** The position the line ends in, as made by `positionKey`. */
  key: string
}

/** "1. e4 c5 2. Nf3" becomes ["e4", "c5", "Nf3"]. */
export function splitMoves(text: string): string[] {
  return text.replace(/\d+\.+/g, ' ').split(/\s+/).filter(Boolean)
}

/** Finds openings by name, ECO code or first moves ("e4 c5"). */
export function searchOpenings(openings: Opening[], query: string): Opening[] {
  const wanted = normalize(query)
  const words = wanted.split(' ').filter(Boolean)
  if (words.length === 0) return []

  const moves = splitMoves(query.toLowerCase())
  const startsWithMoves = (opening: Opening) => {
    const line = splitMoves(opening.pgn.toLowerCase())
    return moves.length > 0 && moves.every((move, index) => line[index] === move)
  }
  const matchesName = (opening: Opening) => {
    const text = normalize(`${opening.eco} ${opening.name}`)
    return words.every((word) => text.includes(word))
  }

  const ranked: { opening: Opening; rank: number }[] = []
  for (const opening of openings) {
    if (normalize(opening.name).startsWith(wanted) || startsWithMoves(opening)) {
      ranked.push({ opening, rank: 0 })
    } else if (matchesName(opening)) {
      ranked.push({ opening, rank: 1 })
    }
  }
  return ranked
    .sort((a, b) => a.rank - b.rank || a.opening.pgn.length - b.opening.pgn.length)
    .map(({ opening }) => opening)
}

/** The most recent named position of a game, so names survive unusual move orders. */
export function findOpening(
  byPosition: Map<string, Opening>,
  positions: string[],
): Opening | undefined {
  for (let i = positions.length - 1; i >= 0; i--) {
    const opening = byPosition.get(positions[i])
    if (opening) return opening
  }
  return undefined
}

/** Lowercase, without accents or punctuation: "Grünfeld" and "King's" match plain typing. */
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
