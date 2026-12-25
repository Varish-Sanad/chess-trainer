import { useState, type CSSProperties } from 'react'
import { Chessboard } from 'react-chessboard'
import type { Side } from '../core/exercise'
import { legalTargets, type Hint, type MoveInput } from '../core/trainer'

interface BoardProps {
  fen: string
  orientation: 'white' | 'black'
  side: Side
  interactive: boolean
  lastMove: MoveInput | null
  wrongSquare: string | null
  hint: Hint | null
  arrow?: MoveInput | null
  /** Returns false when the move is illegal, which snaps the piece back. */
  onMove: (move: MoveInput) => boolean
}

const LAST_MOVE: CSSProperties = { backgroundColor: 'var(--board-last)' }
const SELECTED: CSSProperties = { backgroundColor: 'var(--board-selected)' }
const WRONG: CSSProperties = { backgroundColor: 'var(--board-wrong)' }
const HINT: CSSProperties = { boxShadow: 'inset 0 0 0 5px var(--board-hint)' }
const TARGET: CSSProperties = {
  backgroundImage: 'radial-gradient(circle, var(--board-target) 20%, transparent 22%)',
}

export function Board(props: BoardProps) {
  const { fen, orientation, side, interactive, lastMove, wrongSquare, hint, arrow, onMove } =
    props
  const [selection, setSelection] = useState<{ square: string; fen: string } | null>(null)

  // A selection only counts for the position it was made in.
  const selected = interactive && selection?.fen === fen ? selection.square : null

  // The library's own `piece` argument is stale while a move animates, so ask the rules engine.
  function handleSquareClick(square: string) {
    if (!interactive) return
    if (square === selected) {
      setSelection(null)
    } else if (legalTargets(fen, square).length > 0) {
      setSelection({ square, fen })
    } else if (selected) {
      onMove({ from: selected, to: square })
      setSelection(null)
    }
  }

  const squareStyles: Record<string, CSSProperties> = {}
  const mark = (square: string, style: CSSProperties) => {
    squareStyles[square] = { ...squareStyles[square], ...style }
  }
  if (lastMove) {
    mark(lastMove.from, LAST_MOVE)
    mark(lastMove.to, LAST_MOVE)
  }
  if (hint) {
    mark(hint.from, HINT)
    if (hint.to) mark(hint.to, HINT)
  }
  if (selected) {
    mark(selected, SELECTED)
    for (const target of legalTargets(fen, selected)) mark(target, TARGET)
  }
  if (wrongSquare) mark(wrongSquare, WRONG)

  return (
    <div className="board">
      <Chessboard
        options={{
          id: 'trainer',
          position: fen,
          boardOrientation: orientation,
          animationDurationInMs: 200,
          allowDrawingArrows: false,
          arrows: arrow
            ? [{ startSquare: arrow.from, endSquare: arrow.to, color: 'var(--accent)' }]
            : [],
          dragActivationDistance: 6, // the default of 1px turns shaky taps into drags
          lightSquareStyle: { backgroundColor: 'var(--board-light)' },
          darkSquareStyle: { backgroundColor: 'var(--board-dark)' },
          lightSquareNotationStyle: { color: 'var(--board-dark)' },
          darkSquareNotationStyle: { color: 'var(--board-light)' },
          squareStyles,
          canDragPiece: ({ piece }) => interactive && piece.pieceType.startsWith(side),
          onPieceDrop: ({ sourceSquare, targetSquare }) =>
            targetSquare !== null && onMove({ from: sourceSquare, to: targetSquare }),
          onSquareClick: ({ square }) => handleSquareClick(square),
        }}
      />
    </div>
  )
}
