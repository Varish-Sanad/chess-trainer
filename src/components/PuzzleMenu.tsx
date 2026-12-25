import { useMemo, useState } from 'react'
import {
  filterPuzzles,
  groupThemes,
  themeLabel,
  type Puzzle,
  type PuzzleFilter,
} from '../core/puzzles'
import { ScreenHeader } from './ScreenHeader'

interface PuzzleMenuProps {
  puzzles: Puzzle[]
  bounds: { min: number; max: number }
  filter: PuzzleFilter
  solvedCount: number
  mistakesLeft: number
  mistakeCount: number
  onMistakes: () => void
  onFilter: (filter: PuzzleFilter) => void
  /** Opens a puzzle with this theme, or any theme when it is empty. */
  onStart: (theme: string) => void
}

export function PuzzleMenu(props: PuzzleMenuProps) {
  const { puzzles, bounds, filter, solvedCount, mistakesLeft, mistakeCount, onFilter, onStart } =
    props
  const { minRating, maxRating, theme } = filter

  // Fixed on arrival, so choosing a theme never opens or closes a section by itself.
  const [initialTheme] = useState(theme)

  const steps: number[] = []
  for (let rating = bounds.min; rating <= bounds.max; rating += 100) steps.push(rating)

  // Counts follow the rating range, so a theme never promises puzzles it can't deliver.
  const counts = useMemo(() => {
    const result = new Map<string, number>()
    for (const puzzle of filterPuzzles(puzzles, { minRating, maxRating, theme: '' })) {
      for (const name of puzzle.themes) result.set(name, (result.get(name) ?? 0) + 1)
    }
    return result
  }, [puzzles, minRating, maxRating])
  const groups = groupThemes([...counts.keys()])

  return (
    <main className="tabbed">
      <ScreenHeader title="Puzzles" />

      <section className="card">
        <h2>From your games</h2>
        <p className="detail">{mistakeStatus(mistakesLeft, mistakeCount)}</p>
        <button
          type="button"
          className={mistakesLeft > 0 ? 'primary' : undefined}
          onClick={props.onMistakes}
        >
          {mistakeCount === 0 ? 'Go to games' : mistakesLeft > 0 ? 'Fix your mistakes' : 'Practice again'}
        </button>
      </section>

      <section className="stack">
        <div className="row">
          <h2>Puzzle library</h2>
          <span className="detail">{solvedCount.toLocaleString()} solved</span>
        </div>
        <div className="filters">
          <label>
            Rating from
            <select
              value={minRating}
              onChange={(event) => onFilter({ ...filter, minRating: Number(event.target.value) })}
            >
              {steps.filter((rating) => rating < maxRating).map(option)}
            </select>
          </label>
          <label>
            Rating to
            <select
              value={maxRating}
              onChange={(event) => onFilter({ ...filter, maxRating: Number(event.target.value) })}
            >
              {steps.filter((rating) => rating > minRating).map(option)}
            </select>
          </label>
        </div>
        <button
          type="button"
          className={mistakesLeft > 0 ? undefined : 'primary'}
          onClick={() => onStart('')}
        >
          Solve a mix
        </button>
        <p className="detail">Or tap a theme to practice just that.</p>
      </section>

      <div>
        {groups.map((group, index) => (
          <details key={group.title} open={index === 0 || group.themes.includes(initialTheme)}>
            <summary>
              {group.title}
              <span className="detail">{group.themes.length}</span>
            </summary>
            <div className="chips">
              {group.themes.map((name) => (
                <button key={name} type="button" onClick={() => onStart(name)}>
                  {themeLabel(name)} <span className="detail">{counts.get(name)}</span>
                </button>
              ))}
            </div>
          </details>
        ))}
      </div>
    </main>
  )
}

function mistakeStatus(left: number, total: number): string {
  if (total === 0) return 'Review a game, and the moves you got wrong turn up here as puzzles.'
  if (left === 0) return `All ${total} solved. Review another game to find more.`
  return `${left} of ${total} still to solve.`
}

function option(rating: number) {
  return (
    <option key={rating} value={rating}>
      {rating}
    </option>
  )
}
