/** One line of play suggested by the engine, scored from the side to move. */
export interface EngineLine {
  score: { type: 'cp' | 'mate'; value: number }
  /** Moves in UCI form, such as "e2e4" or "a7a8q". */
  moves: string[]
}

/**
 * Reads a UCI "info" message. `rank` is 1 for the best line. Messages without a full
 * score, and those giving only an upper or lower bound, return null.
 */
export function parseInfo(message: string): { rank: number; line: EngineLine } | null {
  const match = message.match(/^info .*?\bscore (cp|mate) (-?\d+) (?!upperbound|lowerbound).*?\bpv (.+)$/)
  if (!match) return null
  const [, type, value, moves] = match
  const rank = Number(message.match(/\bmultipv (\d+)/)?.[1] ?? 1)
  return {
    rank,
    line: {
      score: { type: type as 'cp' | 'mate', value: Number(value) },
      moves: moves.trim().split(/\s+/),
    },
  }
}
