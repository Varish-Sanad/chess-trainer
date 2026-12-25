import { useMemo } from 'react'
import type { Exercise } from '../core/exercise'
import { searchOpenings, type Opening } from '../core/openings'
import { mainLine, replay } from '../core/review'
import { ImportForm } from './ImportForm'
import { MiniBoard } from './MiniBoard'
import { ScreenHeader } from './ScreenHeader'

const MAX_RESULTS = 40

interface OpeningsProps {
  /** Null while loading. */
  openings: Opening[] | null
  loadFailed: boolean
  query: string
  builtIn: Exercise[]
  saved: Exercise[]
  onSearch: (query: string) => void
  /** Opens the explorer, at this opening when one is given. */
  onExplore: (opening?: Opening) => void
  onTrain: (exercise: Exercise) => void
  /** Returns false when the openings could not be saved. */
  onAdd: (exercises: Exercise[]) => boolean
  onDelete: (exercise: Exercise) => void
}

export function Openings(props: OpeningsProps) {
  const { openings, loadFailed, query, builtIn, saved, onExplore, onTrain, onDelete } = props
  const results = useMemo(() => searchOpenings(openings ?? [], query), [openings, query])

  return (
    <main className="tabbed">
      <ScreenHeader title="Openings" />
      <label className="field">
        <span className="visually-hidden">Search openings</span>
        <input
          type="search"
          placeholder="Search: Caro-Kann, or e4 c5"
          autoCapitalize="none"
          autoCorrect="off"
          value={query}
          onChange={(event) => props.onSearch(event.target.value)}
        />
      </label>

      {query.trim() ? (
        <>
          <p className="detail" role="status">
            {openings ? searchStatus(results.length) : loadStatus(loadFailed)}
          </p>
          <ul className="lines">
            {results.slice(0, MAX_RESULTS).map((opening) => (
              <li key={opening.key}>
                <button type="button" onClick={() => onExplore(opening)}>
                  <span>{opening.name}</span>
                  <span className="detail">({opening.pgn})</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <section className="card">
            <h2>Explore move by move</h2>
            <p className="detail">
              Pick your moves and the replies you want to be ready for, then train them.
            </p>
            <button
              type="button"
              className="primary"
              disabled={!openings}
              onClick={() => onExplore()}
            >
              Explore openings
            </button>
            {!openings && loadFailed && <p className="detail">{loadStatus(loadFailed)}</p>}
          </section>

          <h2>Saved openings</h2>
          <ul className="lines">
            {[...saved, ...builtIn].map((exercise) => (
              <li key={exercise.id}>
                <button type="button" className="with-board" onClick={() => onTrain(exercise)}>
                  <MiniBoard fen={lastPosition(exercise)} side={exercise.side} />
                  <span>
                    {exercise.name}
                    <span className="detail">
                      Play as {exercise.side === 'w' ? 'White' : 'Black'}
                    </span>
                  </span>
                </button>
                {saved.includes(exercise) && (
                  <button
                    type="button"
                    className="icon"
                    aria-label={`Delete ${exercise.name}`}
                    onClick={() => {
                      if (confirm(`Delete “${exercise.name}”?`)) onDelete(exercise)
                    }}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
                    </svg>
                  </button>
                )}
              </li>
            ))}
          </ul>
          <details>
            <summary>Add your own from a PGN</summary>
            <ImportForm onImport={props.onAdd} />
          </details>
        </>
      )}
    </main>
  )
}

function lastPosition({ startFen, moves }: Exercise): string {
  const positions = replay(startFen, mainLine(moves))
  return positions[positions.length - 1].fen
}

function loadStatus(failed: boolean): string {
  return failed ? 'Openings could not be loaded. Reload the page to try again.' : 'Loading openings…'
}

function searchStatus(count: number): string {
  if (count === 0) return 'No opening matches. Try fewer words.'
  if (count > MAX_RESULTS) return `Showing ${MAX_RESULTS} of ${count}. Add a word to narrow it down.`
  return count === 1 ? '1 match' : `${count} matches`
}
