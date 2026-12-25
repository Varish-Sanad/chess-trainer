import { useEffect, useState } from 'react'
import type { Exercise } from '../core/exercise'
import { LEVELS, outcomeOf, type ComputerGame } from '../core/play'
import {
  filterPuzzles,
  pickPuzzle,
  puzzleExercise,
  ratingBounds,
  startingFilter,
  type Puzzle,
} from '../core/puzzles'
import { gameTitle, summarize, type GameReview, type PracticeItem } from '../core/review'
import { getPhase, playReply, startTrainer } from '../core/trainer'
import { loadPuzzles } from '../data/loadPuzzles'
import { loadPuzzleFilter, loadSolved } from '../data/storage'
import { MiniBoard } from './MiniBoard'
import { ScreenHeader } from './ScreenHeader'

interface HomeProps {
  /** The newest mistake that hasn't been solved yet. */
  mistake: PracticeItem | undefined
  lastExercise: Exercise | null
  game: ComputerGame | null
  lastReview: GameReview | undefined
  onMistake: (item: PracticeItem) => void
  onPuzzle: (puzzle: Puzzle) => void
  onTrain: (exercise: Exercise) => void
  onOpenings: () => void
  onPlay: () => void
  onReport: (review: GameReview) => void
  onGames: () => void
}

/** Opens on a real position to solve, then what to carry on with. */
export function Home(props: HomeProps) {
  const { mistake, lastExercise, game, lastReview } = props
  const puzzle = usePuzzle(!mistake)

  const exercise = mistake?.exercise ?? (puzzle && puzzleExercise(puzzle))
  const color = exercise?.side === 'b' ? 'Black' : 'White'
  const unfinished = game && !outcomeOf(game)

  return (
    <main className="tabbed">
      <ScreenHeader title="Chess Trainer" />

      <section className="card up-next">
        {exercise ? <MiniBoard {...positionToSolve(exercise)} /> : <div className="mini-board" />}
        <div className="stack">
          <h2>{mistake ? 'Have another go' : 'Find the best move'}</h2>
          <p className="detail">
            {mistake && `${mistake.summary} What was better?`}
            {!mistake && puzzle && `${color} to play. Rated ${puzzle.rating}.`}
          </p>
        </div>
        <button
          type="button"
          className="primary"
          disabled={!exercise}
          onClick={() => {
            if (mistake) props.onMistake(mistake)
            else if (puzzle) props.onPuzzle(puzzle)
          }}
        >
          Solve it
        </button>
      </section>

      <ul className="lines">
        <li>
          {unfinished ? (
            <Row title="Resume your game" detail={`Against the computer, ${LEVELS[game.level].name}`} onClick={props.onPlay} />
          ) : (
            <Row title="Play the computer" detail="Then see where the game turned" onClick={props.onPlay} />
          )}
        </li>
        <li>
          {lastExercise ? (
            <Row title="Continue your opening" detail={lastExercise.name} onClick={() => props.onTrain(lastExercise)} />
          ) : (
            <Row title="Learn an opening" detail="Search by name, or explore move by move" onClick={props.onOpenings} />
          )}
        </li>
        <li>
          {lastReview ? (
            <Row
              title="Your last review"
              detail={`${gameTitle(lastReview)}, ${summarize(lastReview, lastReview.side).accuracy ?? 0}% accuracy`}
              onClick={() => props.onReport(lastReview)}
            />
          ) : (
            <Row title="Review a game" detail="Paste one you played somewhere else" onClick={props.onGames} />
          )}
        </li>
      </ul>
    </main>
  )
}

function Row({ title, detail, onClick }: { title: string; detail: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}>
      <span>{title}</span>
      <span className="detail one-line">{detail}</span>
    </button>
  )
}

/** One puzzle at the user's own rating, the same one until the page is left. */
function usePuzzle(wanted: boolean): Puzzle | null {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  useEffect(() => {
    if (!wanted) return
    let left = false
    loadPuzzles().then(
      (puzzles) => {
        if (left) return
        const filter = startingFilter(ratingBounds(puzzles), loadPuzzleFilter())
        const matches = filterPuzzles(puzzles, { ...filter, theme: '' })
        setPuzzle(pickPuzzle(matches, loadSolved('puzzles')) ?? null)
      },
      () => {}, // the rest of the page works without a puzzle
    )
    return () => {
      left = true
    }
  }, [wanted])
  return puzzle
}

/** Puzzles start with the opponent's move, so show the position after it. */
function positionToSolve(exercise: Exercise) {
  const start = startTrainer(exercise)
  const { fen } = getPhase(start) === 'opponent' ? playReply(start) : start
  return { fen, side: exercise.side }
}
