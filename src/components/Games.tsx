import { useState, type SubmitEvent } from 'react'
import { parsePgn, type PgnGame } from '../core/pgn'
import { LEVELS, outcomeOf, type ComputerGame } from '../core/play'
import { gameTitle, summarize, type GameReview } from '../core/review'
import { PgnInput } from './PgnInput'
import { ScreenHeader } from './ScreenHeader'

interface GamesProps {
  game: ComputerGame | null
  reviews: GameReview[]
  onPlay: () => void
  onReview: (game: PgnGame) => void
  onOpen: (review: GameReview) => void
}

export function Games({ game, reviews, onPlay, onReview, onOpen }: GamesProps) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const unfinished = game && !outcomeOf(game)

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    try {
      const [first] = parsePgn(text)
      if (!first || first.moves.length === 0) throw new Error('No moves found in this PGN.')
      onReview(first)
    } catch (reason) {
      setError((reason as Error).message)
    }
  }

  return (
    <main className="tabbed">
      <ScreenHeader title="Games" />

      <section className="card">
        <h2>Play the computer</h2>
        <p className="detail">
          {unfinished
            ? `You have a game going against ${LEVELS[game.level].name}.`
            : 'Five levels, from beginner to full strength. Review the game when it’s over.'}
        </p>
        <button type="button" className="primary" onClick={onPlay}>
          {unfinished ? 'Resume game' : 'Play'}
        </button>
      </section>

      <details open={reviews.length === 0}>
        <summary>Review a game from another site</summary>
        <form className="import" onSubmit={handleSubmit}>
          <p className="detail">
            Copy the PGN of a finished game (on most sites it’s under Share) and paste it here.
          </p>
          <PgnInput text={text} placeholder="1. e4 e5 2. Nf3 Nc6…" onChange={setText} />
          <button type="submit">Review game</button>
          {error && (
            <p role="alert" className="wrong">
              {error}
            </p>
          )}
        </form>
      </details>

      {reviews.length > 0 && (
        <section className="stack">
          <div className="row">
            <h2>Reviewed games</h2>
            <span className="detail">Accuracy</span>
          </div>
          <ul className="lines">
            {reviews.map((review) => (
              <li key={review.id}>
                <button type="button" className="with-score" onClick={() => onOpen(review)}>
                  <span>
                    {gameTitle(review)}
                    <span className="detail">{reviewDetail(review)}</span>
                  </span>
                  <span>{summarize(review, review.side).accuracy ?? '–'}%</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

function reviewDetail({ reviewedAt, opening }: GameReview): string {
  const date = new Date(reviewedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return opening ? `${date} · ${opening}` : date
}
