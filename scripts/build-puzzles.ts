// Saves a selection of Lichess puzzles (CC0) to src/data/puzzles.json.
// Usage: npm run puzzles -- [minRating] [maxRating] [count]
import { writeFile } from 'node:fs/promises'
import { zstdDecompressSync } from 'node:zlib'
import { Chess } from 'chess.js'
import { positionKey } from '../src/core/position.ts'

const SOURCE = 'https://database.lichess.org/lichess_db_puzzle.csv.zst'
const OUTPUT = new URL('../src/data/puzzles.json', import.meta.url)

const MIN_POPULARITY = 90
const MIN_PLAYS = 1000
/** A high deviation means the rating is still uncertain. */
const MAX_DEVIATION = 90
const BUCKET_WIDTH = 100
/** Tags about length, source or evaluation, which are no use as something to practice. */
const SKIPPED_THEMES = new Set([
  'short', 'long', 'veryLong', 'oneMove', 'master', 'masterVsMaster', 'superGM',
  'crushing', 'advantage', 'equality',
])

const [minRating = 1000, maxRating = 1600, count = 3000] = process.argv.slice(2).map(Number)
if (!(minRating < maxRating && count > 0)) {
  console.error('Usage: npm run puzzles -- [minRating] [maxRating] [count]')
  process.exit(1)
}

// Equal shares per 100 points, so the range isn't dominated by its most common ratings.
const bucketCount = Math.ceil((maxRating - minRating) / BUCKET_WIDTH)
const bucketSize = Math.ceil(count / bucketCount)
const buckets: unknown[][][] = Array.from({ length: bucketCount }, () => [])

let scanned = 0
for await (const line of readLines(SOURCE)) {
  if (scanned++ === 0) {
    if (!line.startsWith('PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes')) {
      throw new Error(`Unexpected columns: ${line}`)
    }
    continue
  }
  const [id, fen, moves, ratingText, deviation, popularity, plays, themeText] = line.split(',')
  const rating = Number(ratingText)
  if (!(rating >= minRating && rating <= maxRating)) continue
  const bucket = buckets[Math.min(Math.floor((rating - minRating) / BUCKET_WIDTH), bucketCount - 1)]
  if (bucket.length >= bucketSize) continue
  if (Number(popularity) < MIN_POPULARITY || Number(plays) < MIN_PLAYS) continue
  if (Number(deviation) > MAX_DEVIATION || !isPlayable(fen, moves)) continue

  bucket.push([id, fen, moves, rating, themeText.split(' ').filter((t) => !SKIPPED_THEMES.has(t))])
  if (buckets.every((other) => other.length >= bucketSize)) break
}

const puzzles = buckets.flat().slice(0, count)
await writeFile(OUTPUT, `[\n${puzzles.map((puzzle) => JSON.stringify(puzzle)).join(',\n')}\n]\n`)
console.log(`Saved ${puzzles.length} puzzles after reading ${scanned.toLocaleString()} rows.`)

/** The trainer ends a run when a position repeats, so such puzzles would stop early. */
function isPlayable(fen: string, moves: string): boolean {
  try {
    const chess = new Chess(fen)
    const seen = new Set([positionKey(chess.fen())])
    for (const move of moves.split(' ')) {
      const key = positionKey(chess.move(move).after)
      if (seen.has(key)) return false
      seen.add(key)
    }
    return true
  } catch {
    return false
  }
}

async function* readLines(url: string): AsyncGenerator<string> {
  const decoder = new TextDecoder()
  let rest = ''
  for await (const block of readBlocks(url)) {
    const lines = (rest + decoder.decode(block, { stream: true })).split('\n')
    rest = lines.pop() ?? ''
    yield* lines
  }
  if (rest) yield rest
}

/**
 * The file is a series of separately compressed blocks. Each is preceded by a 12-byte
 * header (magic number, payload length, block size) that Node's own zstd stream rejects.
 * Leaving the loop early cancels the download.
 */
async function* readBlocks(url: string): AsyncGenerator<Buffer> {
  const HEADER_SIZE = 12
  const HEADER_MAGIC = 0x184d2a50
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`)

  let chunks: Buffer[] = []
  let received = 0
  let needed = HEADER_SIZE
  for await (const chunk of response.body) {
    chunks.push(Buffer.from(chunk))
    received += chunk.length
    while (received >= needed) {
      const buffer = Buffer.concat(chunks)
      if (buffer.readUInt32LE(0) !== HEADER_MAGIC) throw new Error('Unexpected file format.')
      const end = HEADER_SIZE + buffer.readUInt32LE(8)
      if (received >= end) {
        yield zstdDecompressSync(buffer.subarray(HEADER_SIZE, end))
        chunks = [buffer.subarray(end)]
        received -= end
        needed = HEADER_SIZE
      } else {
        chunks = [buffer]
        needed = end
      }
    }
  }
}
