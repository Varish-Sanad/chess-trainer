import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Evaluation, Verdict } from '../core/review'

export interface ChartPoint {
  evaluation: Evaluation
  /** Such as "14. Nxe5". */
  label: string
  verdict: Verdict | null
}

interface AdvantageChartProps {
  points: ChartPoint[]
  selected: number
  onSelect: (index: number) => void
}

/** White's winning chances through the game. Also a slider for moving through it. */
export function AdvantageChart({ points, selected, onSelect }: AdvantageChartProps) {
  const [hovered, setHovered] = useState<number | null>(null)
  const last = points.length - 1
  const x = (index: number) => (index / Math.max(last, 1)) * 100
  const y = (index: number) => 100 - points[index].evaluation.white

  const line = points.map((_, index) => `${x(index)},${y(index)}`).join(' ')

  function indexAt(event: PointerEvent<HTMLElement>): number {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - left) / width
    return Math.round(Math.min(1, Math.max(0, ratio)) * last)
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const index = indexAt(event)
    if (event.pointerType === 'mouse') setHovered(index)
    if (event.buttons > 0) onSelect(index)
  }

  function handleKeyDown(event: KeyboardEvent) {
    const target = {
      ArrowLeft: selected - 1,
      ArrowRight: selected + 1,
      Home: 0,
      End: last,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    event.stopPropagation()
    onSelect(Math.min(last, Math.max(0, target)))
  }

  const marker = hovered ?? selected
  return (
    <figure className="chart">
      <figcaption>
        <span>White’s winning chances</span>
        <span>
          <strong>{Math.round(points[marker].evaluation.white)}%</strong> {points[marker].label}
        </span>
      </figcaption>
      <div
        className="plot"
        role="slider"
        tabIndex={0}
        aria-label="Move through the game"
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={selected}
        aria-valuetext={`${points[selected].label}, White ${Math.round(points[selected].evaluation.white)}%`}
        onPointerDown={(event) => onSelect(indexAt(event))}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHovered(null)}
        onKeyDown={handleKeyDown}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={`0,100 ${line} 100,100`} />
          <line className="middle" x1="0" x2="100" y1="50" y2="50" />
          <polyline points={line} />
          <line className="cursor" x1={x(marker)} x2={x(marker)} y1="0" y2="100" />
        </svg>
        {points.map(({ verdict, label }, index) =>
          verdict === 'blunder' || verdict === 'mistake' ? (
            <span
              key={label}
              className={`dot ${verdict}`}
              style={{ left: `${x(index)}%`, top: `${y(index)}%` }}
            />
          ) : null,
        )}
      </div>
    </figure>
  )
}
