import { defaultPieces } from 'react-chessboard'
import type { Side } from '../core/exercise'

/** A small picture of a position. Whatever it illustrates should also be said in words. */
export function MiniBoard({ fen, side }: { fen: string; side: Side }) {
  const squares = fen
    .split(' ')[0]
    .replaceAll('/', '')
    .replace(/\d/g, (empty) => ' '.repeat(Number(empty)))
    .split('')
  if (side === 'b') squares.reverse()

  return (
    <div className="mini-board" aria-hidden="true">
      {squares.map((piece, index) => (
        <span key={index} className={(Math.floor(index / 8) + index) % 2 === 1 ? 'dark' : undefined}>
          {piece !== ' ' &&
            defaultPieces[(piece === piece.toUpperCase() ? 'w' : 'b') + piece.toUpperCase()]()}
        </span>
      ))}
    </div>
  )
}
