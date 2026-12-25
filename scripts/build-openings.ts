// Regenerates src/data/openings.json from the lichess-org/chess-openings data (CC0).
// Usage: npm run openings
import { writeFile } from 'node:fs/promises'
import { Chess } from 'chess.js'
import { positionKey } from '../src/core/position.ts'

const SOURCE = 'https://raw.githubusercontent.com/lichess-org/chess-openings/master'
const OUTPUT = new URL('../src/data/openings.json', import.meta.url)

const volumes = await Promise.all(
  ['a', 'b', 'c', 'd', 'e'].map(async (volume) => {
    const response = await fetch(`${SOURCE}/${volume}.tsv`)
    if (!response.ok) throw new Error(`${volume}.tsv: HTTP ${response.status}`)
    return response.text()
  }),
)

const rows = volumes.flatMap((text) =>
  text
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => {
      const [eco, name, pgn] = line.trim().split('\t')
      const chess = new Chess()
      chess.loadPgn(pgn)
      return [eco, name, pgn, positionKey(chess.fen())]
    }),
)

await writeFile(OUTPUT, `[\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]\n`)
console.log(`Saved ${rows.length} openings.`)
