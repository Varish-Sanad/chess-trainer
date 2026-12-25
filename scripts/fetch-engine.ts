// Downloads the Stockfish chess engine (GPL-3.0) into public/stockfish.
// This is the "lite single-threaded" build: small, and it needs no special server headers.
// Usage: npm run engine
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'

const VERSION = '19.0.2'
const REPO = 'https://github.com/nmrugg/stockfish.js'
const OUTPUT = new URL('../public/stockfish/', import.meta.url)

const FILES = [
  {
    name: 'stockfish-19-lite-single.js',
    sha256: '2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c',
  },
  {
    name: 'stockfish-19-lite-single.wasm',
    sha256: 'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de',
  },
]

await mkdir(OUTPUT, { recursive: true })
await Promise.all(
  FILES.map(async ({ name, sha256 }) => {
    const data = await download(`${REPO}/releases/download/v${VERSION}/${name}`)
    if (createHash('sha256').update(data).digest('hex') !== sha256) {
      throw new Error(`${name} does not match its checksum.`)
    }
    await writeFile(new URL(name, OUTPUT), data)
  }),
)
const license = await download('https://raw.githubusercontent.com/nmrugg/stockfish.js/master/Copying.txt')
await writeFile(new URL('LICENSE.txt', OUTPUT), license)
console.log(`Saved Stockfish ${VERSION}.`)

async function download(url: string): Promise<Buffer> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}
