/**
 * Identifies a position regardless of how it was reached: pieces, side to move,
 * castling rights and en passant square. The two move counters of the FEN are dropped.
 *
 * chess.js only writes the en passant square when the capture is legal, so an irrelevant
 * double pawn push does not make equal positions look different.
 */
export function positionKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ')
}

export function sideToMove(fen: string): 'w' | 'b' {
  return fen.split(' ')[1] as 'w' | 'b'
}
