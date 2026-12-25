import { defaultPieces } from 'react-chessboard'
import type { Side } from '../core/exercise'

interface PromotionPickerProps {
  side: Side
  onPick: (piece: string) => void
  onCancel: () => void
}

const CHOICES = [
  ['q', 'Queen'],
  ['r', 'Rook'],
  ['b', 'Bishop'],
  ['n', 'Knight'],
]

export function PromotionPicker({ side, onPick, onCancel }: PromotionPickerProps) {
  return (
    <div className="promotion" role="group" aria-label="Promote to">
      <div>
        {CHOICES.map(([piece, label]) => (
          <button key={piece} type="button" aria-label={label} onClick={() => onPick(piece)}>
            {defaultPieces[side + piece.toUpperCase()]()}
          </button>
        ))}
      </div>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
    </div>
  )
}
