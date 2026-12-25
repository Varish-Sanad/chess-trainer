import { sideToMove } from '../core/position'

interface MoveListProps {
  startFen: string
  moves: string[]
  title: string
}

export function MoveList({ startFen, moves, title }: MoveListProps) {
  // A game that starts with Black to move leaves White's first cell empty.
  const cells = sideToMove(startFen) === 'w' ? moves : ['…', ...moves]
  const rows = []
  for (let i = 0; i < cells.length; i += 2) {
    rows.push(
      <li key={i}>
        {[i, i + 1].map((index) => (
          <span key={index} className={index === cells.length - 1 ? 'current' : undefined}>
            {cells[index]}
          </span>
        ))}
      </li>,
    )
  }
  return (
    <div className="moves">
      <h2>{title}</h2>
      <ol start={Number(startFen.split(' ')[5]) || 1}>{rows}</ol>
    </div>
  )
}
