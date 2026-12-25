import { Chess } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { sideToMove } from '../core/position'
import {
  gameTitle,
  isMistake,
  moveNumber,
  practiceItems,
  replay,
  summarize,
  type GameReview,
  type ReviewedMove,
  type Verdict,
} from '../core/review'
import type { Side } from '../core/exercise'
import { AdvantageChart, type ChartPoint } from './AdvantageChart'
import { Board } from './Board'
import { ScreenHeader } from './ScreenHeader'
import { SideToggle } from './SideToggle'

const VERDICTS: Record<Verdict, { symbol: string; text: string }> = {
  opening: { symbol: '', text: 'Known opening move' },
  best: { symbol: '', text: 'Best move' },
  good: { symbol: '', text: 'Good move' },
  inaccuracy: { symbol: '?!', text: 'Inaccuracy' },
  mistake: { symbol: '?', text: 'Mistake' },
  blunder: { symbol: '??', text: 'Blunder' },
}

interface ReviewReportProps {
  review: GameReview
  onSideChange: (side: Side) => void
  onPractice: () => void
  /** Opens the explorer where the game left known openings. Missing if it had none. */
  onStudyOpening?: () => void
  /** Plays the game on from after these moves. */
  onPlayFrom: (sans: string[]) => void
  onBack: () => void
}

export function ReviewReport(props: ReviewReportProps) {
  const { review, onSideChange, onPractice, onStudyOpening, onPlayFrom, onBack } = props
  const { moves, side } = review
  /** Position on the board: 0 is the start, `n` is after move `n`. */
  const [index, setIndex] = useState(0)

  const positions = useMemo(
    () => replay(review.startFen, review.moves.map((move) => move.san)),
    [review],
  )
  const labels = moves.map((move, i) => `${moveNumber(positions[i].fen)} ${move.san}`)
  const points: ChartPoint[] = [
    { evaluation: review.start, label: 'Start', verdict: null },
    ...moves.map((move, i) => ({
      evaluation: move.evaluation,
      label: labels[i],
      verdict: move.verdict,
    })),
  ]

  const move: ReviewedMove | undefined = moves[index - 1]
  const before = positions[index - 1]
  const showBetter = move && before && ['inaccuracy', 'mistake', 'blunder'].includes(move.verdict)
  const better = showBetter ? new Chess(before.fen).move(move.best) : null

  const mover = before && sideToMove(before.fen)
  const chanceAt = (i: number) => {
    const { white } = points[i].evaluation
    return Math.round(mover === 'b' ? 100 - white : white)
  }

  const isOwn = (i: number) => sideToMove(positions[i].fen) === side
  /** On your own mistake, playing on starts from before it. */
  const canRetry = showBetter && isOwn(index - 1)
  const nextMistake = moves.findIndex((other, i) => i >= index && isOwn(i) && isMistake(other))
  const practiceCount = useMemo(() => practiceItems(review).length, [review])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement) return
      if (event.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1))
      if (event.key === 'ArrowRight') setIndex((i) => Math.min(moves.length, i + 1))
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [moves.length])

  const summaries = { w: summarize(review, 'w'), b: summarize(review, 'b') }

  return (
    <main className="trainer review">
      <ScreenHeader title={gameTitle(review)} subtitle={review.opening} onBack={onBack} />

      <Board
        fen={positions[index].fen}
        orientation={side === 'w' ? 'white' : 'black'}
        side={side}
        interactive={false}
        lastMove={positions[index].lastMove}
        wrongSquare={null}
        hint={null}
        arrow={better && { from: better.from, to: better.to }}
        onMove={() => false}
      />

      <section className="panel">
        <div className="feedback" role="status">
          <p className="row headline">
            <span>{move ? labels[index - 1] : 'Start of the game'}</span>
            <span className="score">{points[index].evaluation.label}</span>
          </p>
          {move ? (
            <p>
              <span className={`verdict ${move.verdict}`}>
                {VERDICTS[move.verdict].symbol} {VERDICTS[move.verdict].text}.
              </span>{' '}
              {showBetter && (
                <span className="detail">
                  {move.best} was better. {mover === 'w' ? 'White' : 'Black'}’s winning chances fell
                  from {chanceAt(index - 1)}% to {chanceAt(index)}%.
                </span>
              )}
            </p>
          ) : (
            <p className="detail">Step through the moves, or drag along the chart.</p>
          )}
        </div>

        <AdvantageChart points={points} selected={index} onSelect={setIndex} />

        <div className="row">
          <span className="detail">You played</span>
          <SideToggle side={side} onChange={onSideChange} />
        </div>

        <button
          type="button"
          className="primary"
          disabled={practiceCount === 0}
          onClick={onPractice}
        >
          {practiceCount === 0
            ? 'No mistakes to practice'
            : `Practice your ${practiceCount} ${practiceCount === 1 ? 'mistake' : 'mistakes'}`}
        </button>
        <div className="actions">
          <button type="button" disabled={!onStudyOpening} onClick={onStudyOpening}>
            Study opening
          </button>
          <button
            type="button"
            onClick={() => {
              const kept = moves.slice(0, canRetry ? index - 1 : index)
              onPlayFrom(kept.map((other) => other.san))
            }}
          >
            {canRetry ? 'Retry this move' : 'Play from here'}
          </button>
        </div>

        <table>
          <thead>
            <tr>
              <td />
              <th scope="col">{review.white}</th>
              <th scope="col">{review.black}</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['Accuracy', 'accuracy'],
                ['?? Blunders', 'blunders'],
                ['? Mistakes', 'mistakes'],
                ['?! Inaccuracies', 'inaccuracies'],
              ] as const
            ).map(([label, key]) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td>{summaries.w[key] ?? '–'}</td>
                <td>{summaries.b[key] ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <ol className="move-buttons" aria-label="Moves">
          {moves.map((other, i) => (
            <li key={labels[i]}>
              <button
                type="button"
                aria-current={i + 1 === index ? 'step' : undefined}
                onClick={() => setIndex(i + 1)}
              >
                {i === 0 || sideToMove(positions[i].fen) === 'w' ? labels[i] : other.san}
                <span className={`verdict ${other.verdict}`}>{VERDICTS[other.verdict].symbol}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="bottom-bar">
          <button
            type="button"
            className="icon"
            aria-label="Previous move"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button
            type="button"
            className="icon"
            aria-label="Next move"
            disabled={index === moves.length}
            onClick={() => setIndex(index + 1)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <button
            type="button"
            className="grow"
            disabled={nextMistake === -1}
            onClick={() => setIndex(nextMistake + 1)}
          >
            {nextMistake === -1 ? 'No more mistakes' : 'Your next mistake'}
          </button>
        </div>
      </section>
    </main>
  )
}
