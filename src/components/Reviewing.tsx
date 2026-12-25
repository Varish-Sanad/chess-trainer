import { useEffect, useEffectEvent, useState } from 'react'
import type { PgnGame } from '../core/pgn'
import { reviewGame, type GameReview } from '../core/review'
import { loadOpenings } from '../data/loadOpenings'
import { startEngine, type Engine } from '../engine'
import { ScreenHeader } from './ScreenHeader'

interface ReviewingProps {
  game: PgnGame
  onDone: (review: GameReview) => void
  onBack: () => void
}

/** Runs the review. Leaving the screen stops it. */
export function Reviewing({ game, onDone, onBack }: ReviewingProps) {
  const [progress, setProgress] = useState({ done: 0, total: 1 })
  const [error, setError] = useState('')
  const finish = useEffectEvent(onDone)

  useEffect(() => {
    let left = false
    let engine: Engine | undefined

    async function run() {
      const [started, openings] = await Promise.all([startEngine(), loadOpenings()])
      if (left) return started.stop()
      engine = started
      const review = await reviewGame(game, engine.analyze, openings.byPosition, (done, total) =>
        setProgress({ done, total }),
      )
      if (!left) finish(review)
    }
    run().catch((reason: Error) => {
      if (!left) setError(reason.message)
    })

    return () => {
      left = true
      engine?.stop()
    }
  }, [game])

  return (
    <main>
      <ScreenHeader title="Reviewing your game" onBack={onBack} />
      {error ? (
        <p role="alert" className="wrong">
          {error} Go back and try again.
        </p>
      ) : (
        <>
          <progress value={progress.done} max={progress.total} aria-label="Review progress" />
          <p className="detail">
            {progress.done === 0
              ? 'Starting the engine…'
              : `Checked ${progress.done} of ${progress.total} positions. Keep this screen open.`}
          </p>
        </>
      )}
    </main>
  )
}
