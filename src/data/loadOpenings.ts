import type { Opening } from '../core/openings'

export interface OpeningBook {
  list: Opening[]
  byPosition: Map<string, Opening>
}

let loading: Promise<OpeningBook> | undefined

/** Loaded on demand and once, because the names are larger than the rest of the app. */
export function loadOpenings(): Promise<OpeningBook> {
  loading ??= import('./openings.json').then(({ default: rows }) => {
    const list = rows.map(([eco, name, pgn, key]) => ({ eco, name, pgn, key }))
    return { list, byPosition: new Map(list.map((opening) => [opening.key, opening])) }
  })
  return loading
}
