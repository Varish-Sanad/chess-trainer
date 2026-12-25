import { useEffect, useState } from 'react'
import type { Exercise } from '../core/exercise'
import { findOpening } from '../core/openings'
import {
  getHint,
  getPhase,
  playReply,
  replyCoverage,
  restart,
  startTrainer,
  tryMove,
  type MoveInput,
  type TrainerState,
} from '../core/trainer'
import type { OpeningBook } from '../data/loadOpenings'
import { Board } from './Board'
import { MoveList } from './MoveList'
import { PromotionPicker } from './PromotionPicker'
import { ScreenHeader } from './ScreenHeader'

const REPLY_DELAY_MS = 500
const UNDO_DELAY_MS = 700

interface Mistake {
  fen: string
  square: string
}

interface TrainerProps {
  exercise: Exercise
  /** For naming the opening as it is played. */
  openings?: OpeningBook | null
  /** Shown once the exercise is finished. */
  summary?: string
  onBack: () => void
  onComplete?: () => void
  onNext?: () => void
  /** Offered at the end of an opening, to play the position out. */
  onPlayOn?: (sans: string[]) => void
}

export function Trainer(props: TrainerProps) {
  const { exercise, openings, summary, onBack, onComplete, onNext, onPlayOn } = props
  const [state, setState] = useState(() => startTrainer(exercise))
  const [mistake, setMistake] = useState<Mistake | null>(null)
  const [promotion, setPromotion] = useState<MoveInput | null>(null)
  const [flipped, setFlipped] = useState(false)

  const phase = getPhase(state)
  const hint = mistake ? null : getHint(state)

  useEffect(() => {
    if (phase !== 'opponent') return
    const timer = setTimeout(() => setState(playReply), REPLY_DELAY_MS)
    return () => clearTimeout(timer)
  }, [phase, state])

  useEffect(() => {
    if (!mistake) return
    const timer = setTimeout(() => setMistake(null), UNDO_DELAY_MS)
    return () => clearTimeout(timer)
  }, [mistake])

  useEffect(() => {
    if (phase === 'done') onComplete?.()
  }, [phase, onComplete])

  function handleMove(move: MoveInput): boolean {
    const attempt = tryMove(state, move)
    if (attempt.result === 'illegal') return false
    if (attempt.result === 'needsPromotion') {
      setPromotion(move)
      return false
    }
    setState(attempt.state)
    if (attempt.result === 'wrong') setMistake({ fen: attempt.wrongFen, square: move.to })
    return true
  }

  function handleRestart() {
    setState(restart)
    setMistake(null)
    setPromotion(null)
  }

  const userIsWhite = exercise.side === 'w'
  const { seen, total } = replyCoverage(state)
  const moreToSee = phase === 'done' && seen < total
  const opening = openings && findOpening(openings.byPosition, state.positions)

  return (
    <main className="trainer">
      <ScreenHeader
        title={exercise.name}
        subtitle={`You play ${userIsWhite ? 'White' : 'Black'}`}
        onBack={onBack}
      />

      <div className="board-area">
        <Board
          fen={mistake?.fen ?? state.fen}
          orientation={userIsWhite !== flipped ? 'white' : 'black'}
          side={exercise.side}
          interactive={phase === 'user' && !mistake && !promotion}
          lastMove={mistake ? null : state.lastMove}
          wrongSquare={mistake?.square ?? null}
          hint={hint}
          onMove={handleMove}
        />
        {promotion && (
          <PromotionPicker
            side={exercise.side}
            onPick={(piece) => {
              setPromotion(null)
              handleMove({ ...promotion, promotion: piece })
            }}
            onCancel={() => setPromotion(null)}
          />
        )}
      </div>

      <section className="panel">
        <div className="feedback" role="status">
          <p className={mistake ? 'headline wrong' : 'headline'}>
            {headline(state, mistake !== null)}
          </p>
          <p className={hint ? 'detail hint' : 'detail'}>{hint?.text ?? currentNote(state)}</p>
          {phase === 'done' && summary && <p className="detail">{summary}</p>}
          {moreToSee && (
            <p className="detail">
              You have seen {seen} of {total} replies in these lines.
            </p>
          )}
        </div>

        <div className="actions">
          {onNext && (
            <button type="button" className={phase === 'done' ? 'primary wide' : 'wide'} onClick={onNext}>
              {phase === 'done' ? 'Next puzzle' : 'Skip puzzle'}
            </button>
          )}
          <button
            type="button"
            className={moreToSee ? 'primary' : undefined}
            onClick={handleRestart}
          >
            {moreToSee ? 'Next variation' : 'Restart'}
          </button>
          <button type="button" onClick={() => setFlipped(!flipped)}>
            Flip board
          </button>
          {onPlayOn && phase === 'done' && (
            <button
              type="button"
              className={moreToSee ? 'wide' : 'primary wide'}
              onClick={() => onPlayOn(state.history.map((move) => move.san))}
            >
              Play on against the computer
            </button>
          )}
        </div>

        <MoveList
          startFen={exercise.startFen}
          moves={state.history.map((move) => move.san)}
          title={opening ? `${opening.eco} ${opening.name}` : 'Moves'}
        />
      </section>
    </main>
  )
}

function headline(state: TrainerState, showingMistake: boolean): string {
  const isPuzzle = state.exercise.type === 'puzzle'
  if (showingMistake) return isPuzzle ? 'There’s a better move' : 'Not the move in this line'
  const phase = getPhase(state)
  if (phase === 'done') return isPuzzle ? 'Solved' : 'Line complete'
  if (phase === 'opponent') return state.history.length === 0 ? 'Opponent to move' : 'Correct'
  return state.misses > 0 ? 'Try again' : 'Your move'
}

/** After a reply without a note, the note on your own move stays up. */
function currentNote({ history, exercise }: TrainerState): string | undefined {
  if (exercise.type === 'puzzle') {
    return history.length < 2
      ? `Find the best move for ${exercise.side === 'w' ? 'White' : 'Black'}.`
      : undefined
  }
  if (history.length === 0) return 'Drag a piece, or tap it and then its destination.'
  return history.at(-1)?.note ?? history.at(-2)?.note
}
