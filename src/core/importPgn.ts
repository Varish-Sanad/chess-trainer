import type { Exercise, Side } from './exercise'
import { buildBook } from './moveTree'
import { parsePgn, type PgnGame } from './pgn'
import { sideToMove } from './position'

/** Turns each game in the text into an exercise. Throws an Error with a readable message. */
export function importPgn(text: string, side: Side, name = ''): Exercise[] {
  const games = parsePgn(text)
  if (games.length === 0) throw new Error('No moves found in this PGN.')

  const importId = Date.now()
  const exercises = games.map((game, index): Exercise => {
    const numbered = games.length > 1 ? `${name.trim()} ${index + 1}` : name.trim()
    return {
      id: `import-${importId}-${index}`,
      type: 'opening',
      name: name.trim() ? numbered : (nameFromTags(game.tags) ?? `Imported line ${index + 1}`),
      startFen: game.startFen,
      side,
      moves: game.moves,
    }
  })

  const empty = exercises.find((exercise) => !hasUserMove(exercise))
  if (empty) throw new Error(`“${empty.name}” has no moves for ${side === 'w' ? 'White' : 'Black'}.`)
  return exercises
}

function hasUserMove({ startFen, moves, side }: Exercise): boolean {
  return [...buildBook(startFen, moves, side)].some(
    ([key, continuations]) => sideToMove(key) === side && continuations.length > 0,
  )
}

function nameFromTags(tags: PgnGame['tags']): string | undefined {
  const known = (value?: string) => (value && !/^\?+$/.test(value) ? value : undefined)
  const players = known(tags.White) && known(tags.Black) && `${tags.White} vs ${tags.Black}`
  return known(tags.ChapterName) ?? players ?? known(tags.Event)
}
