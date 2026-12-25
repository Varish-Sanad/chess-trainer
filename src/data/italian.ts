import type { Exercise } from '../core/exercise'
import { parsePgn } from '../core/pgn'

// The 3...Nf6 variation stops where it transposes into the main line, which then carries on.
const PGN = `
1. e4 e5 {Both sides have a pawn in the center. Black’s e5 pawn has no defender yet.}
2. Nf3 Nc6 {Your knight attacked e5 and Black’s knight defended it.}
3. Bc4 Bc5 {Both bishops are on active diagonals. Yours aims at f7, which only the king guards.}
  (3... Nf6 {Black attacks e4 before moving the bishop. Defend the pawn.}
  4. d3 Bc5 {The bishop comes out anyway, so the usual setup still works.}
  5. c3)
4. c3 Nf6 {The c3 pawn prepares a later d4. Black’s knight now attacks your e4 pawn.}
5. d3 d6 {With d3 you defended e4 and opened a path for the bishop on c1.}
6. O-O O-O {Both kings are safe. White can continue with Re1 and prepare d4.}
`

const [game] = parsePgn(PGN)

export const italianGame: Exercise = {
  id: 'opening-italian-quiet',
  type: 'opening',
  name: 'Italian Game, quiet setup',
  startFen: game.startFen,
  side: 'w',
  moves: game.moves,
}
