import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  filterPuzzles,
  pickPuzzle,
  puzzleExercise,
  ratingBounds,
  startingFilter,
  themeLabel,
  type Puzzle,
  type PuzzleFilter,
} from '../core/puzzles'
import { loadPuzzles } from '../data/loadPuzzles'
import { loadPuzzleFilter, loadSolved, savePuzzleFilter, saveSolved } from '../data/storage'
import { PuzzleMenu } from './PuzzleMenu'
import { ScreenHeader } from './ScreenHeader'
import { Trainer } from './Trainer'

interface PuzzlesProps {
  /** Whether a puzzle is open, as opposed to the menu. */
  solving: boolean
  /** The puzzle to open first, when it was picked on the home page. */
  first: Puzzle | null
  mistakesLeft: number
  mistakeCount: number
  onMistakes: () => void
  onSolve: () => void
  onBack: () => void
}

export function Puzzles(props: PuzzlesProps) {
  const [puzzles, setPuzzles] = useState<Puzzle[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    loadPuzzles().then(setPuzzles, () => setLoadFailed(true))
  }, [])

  if (puzzles) return <PuzzleSession {...props} puzzles={puzzles} />
  return (
    <main className="tabbed">
      <ScreenHeader title="Puzzles" />
      <p className="detail" role="status">
        {loadFailed ? 'Puzzles could not be loaded. Reload the page to try again.' : 'Loading puzzles…'}
      </p>
    </main>
  )
}

function PuzzleSession(props: PuzzlesProps & { puzzles: Puzzle[] }) {
  const { puzzles, solving, first, onSolve, onBack } = props
  const bounds = useMemo(() => ratingBounds(puzzles), [puzzles])
  const [filter, setFilter] = useState(() => startingFilter(bounds, loadPuzzleFilter()))
  const [solved, setSolved] = useState(() => loadSolved('puzzles'))
  const [current, setCurrent] = useState(first)

  const matches = useMemo(() => filterPuzzles(puzzles, filter), [puzzles, filter])
  const exercise = useMemo(() => current && puzzleExercise(current), [current])

  const markSolved = useCallback(() => {
    if (!current || solved.has(current.id)) return
    const next = new Set(solved).add(current.id)
    setSolved(next)
    saveSolved('puzzles', next)
  }, [current, solved])

  function changeFilter(next: PuzzleFilter) {
    setFilter(next)
    savePuzzleFilter(next)
  }

  function next() {
    setCurrent(pickPuzzle(matches, solved, current?.id) ?? null)
    window.scrollTo(0, 0)
  }

  function start(theme: string) {
    const chosen = { ...filter, theme }
    changeFilter(chosen)
    setCurrent(pickPuzzle(filterPuzzles(puzzles, chosen), solved, current?.id) ?? null)
    onSolve()
  }

  if (solving && current && exercise) {
    return (
      <Trainer
        key={current.id}
        exercise={exercise}
        summary={`Themes: ${current.themes.map(themeLabel).join(', ')}`}
        onBack={onBack}
        onComplete={markSolved}
        onNext={matches.length > 1 ? next : undefined}
      />
    )
  }
  return (
    <PuzzleMenu
      puzzles={puzzles}
      bounds={bounds}
      filter={filter}
      solvedCount={solved.size}
      mistakesLeft={props.mistakesLeft}
      mistakeCount={props.mistakeCount}
      onMistakes={props.onMistakes}
      onFilter={changeFilter}
      onStart={start}
    />
  )
}
