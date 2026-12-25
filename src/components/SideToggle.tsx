import { useId } from 'react'
import type { Side } from '../core/exercise'

interface SideToggleProps {
  side: Side
  onChange: (side: Side) => void
}

const OPTIONS: [Side, string][] = [
  ['w', 'White'],
  ['b', 'Black'],
]

export function SideToggle({ side, onChange }: SideToggleProps) {
  const name = useId()
  return (
    <fieldset className="side-toggle">
      <legend className="visually-hidden">Play as</legend>
      {OPTIONS.map(([value, label]) => (
        <label key={value}>
          <input
            type="radio"
            name={name}
            checked={side === value}
            onChange={() => onChange(value)}
          />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  )
}
