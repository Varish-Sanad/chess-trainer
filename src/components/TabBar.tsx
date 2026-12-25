import { defaultPieces } from 'react-chessboard'
import type { Route, Tab } from '../router'

const TABS: { tab: Tab; label: string; piece: string }[] = [
  { tab: 'home', label: 'Home', piece: 'wK' },
  { tab: 'openings', label: 'Openings', piece: 'wP' },
  { tab: 'puzzles', label: 'Puzzles', piece: 'wN' },
  { tab: 'games', label: 'Games', piece: 'wR' },
]

interface TabBarProps {
  current: Tab
  onOpen: (route: Route) => void
}

export function TabBar({ current, onOpen }: TabBarProps) {
  return (
    <nav className="tabs" aria-label="Sections">
      {TABS.map(({ tab, label, piece }) => (
        <button
          key={tab}
          type="button"
          aria-current={tab === current ? 'page' : undefined}
          onClick={() => {
            if (tab !== current) onOpen(tab)
          }}
        >
          <span className="piece" aria-hidden="true">
            {defaultPieces[piece]()}
          </span>
          {label}
        </button>
      ))}
    </nav>
  )
}
