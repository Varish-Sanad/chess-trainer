import { useCallback, useState } from 'react'
import { pickPuzzle } from '../core/puzzles'
import type { PracticeItem } from '../core/review'
import { loadSolved, saveSolved } from '../data/storage'
import { ScreenHeader } from './ScreenHeader'
import { Trainer } from './Trainer'

interface PracticeProps {
  items: PracticeItem[]
  /** The mistake to start with, or any unsolved one. */
  firstId: string | null
  onReview: () => void
  onBack: () => void
}

/** Your own mistakes as puzzles, unsolved ones first. */
export function Practice({ items, firstId, onReview, onBack }: PracticeProps) {
  const [solved, setSolved] = useState(() => loadSolved('mistakes'))
  const [current, setCurrent] = useState(
    () => items.find((item) => item.id === firstId) ?? pickPuzzle(items, solved),
  )

  const markSolved = useCallback(() => {
    if (!current || solved.has(current.id)) return
    const next = new Set(solved).add(current.id)
    setSolved(next)
    saveSolved('mistakes', next)
  }, [current, solved])

  if (!current) {
    return (
      <main>
        <ScreenHeader title="Your mistakes" onBack={onBack} />
        <p className="detail">
          Nothing here yet. Review one of your games, and the mistakes you made become puzzles.
        </p>
        <button type="button" className="primary" onClick={onReview}>
          Review a game
        </button>
      </main>
    )
  }
  return (
    <Trainer
      key={current.id}
      exercise={current.exercise}
      summary={current.summary}
      onBack={onBack}
      onComplete={markSolved}
      onNext={items.length > 1 ? () => setCurrent(pickPuzzle(items, solved, current.id)) : undefined}
    />
  )
}
