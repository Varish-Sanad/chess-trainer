import { DEFAULT_POSITION } from 'chess.js'
import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import type { Side } from '../core/exercise'
import {
  LEVELS,
  outcomeOf,
  playMove,
  replayGame,
  takeBack,
  type ComputerGame,
  type Outcome,
} from '../core/play'
import type { MoveInput } from '../core/trainer'
import { startEngine, type Engine } from '../engine'
import { Board } from './Board'
import { MoveList } from './MoveList'
import { PromotionPicker } from './PromotionPicker'
import { ScreenHeader } from './ScreenHeader'
import { SideToggle } from './SideToggle'

/** The weaker levels answer instantly, which looks like a glitch. */
const THINKING_MS = 600

interface PlayProps {
  /** Null to choose the settings for a new one. */
  game: ComputerGame | null
  onChange: (game: ComputerGame | null) => void
  onReview: (game: ComputerGame) => void
  onBack: () => void
}

export function Play({ game, onChange, onReview, onBack }: PlayProps) {
  const [side, setSide] = useState<Side>(game?.side ?? 'w')
  const [level, setLevel] = useState(game?.level ?? 1)

  if (game) {
    return (
      <PlayGame
        game={game}
        onChange={onChange}
        onReview={() => onReview(game)}
        onNew={() => onChange(null)}
        onBack={onBack}
      />
    )
  }
  return (
    <main>
      <ScreenHeader title="Play the computer" onBack={onBack} />
      <div className="row">
        <h2>You play</h2>
        <SideToggle side={side} onChange={setSide} />
      </div>
      <fieldset className="levels">
        <legend>Level</legend>
        {LEVELS.map(({ name }, index) => (
          <label key={name}>
            <input
              type="radio"
              name="level"
              checked={index === level}
              onChange={() => setLevel(index)}
            />
            {name}
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        className="primary"
        onClick={() => onChange({ startFen: DEFAULT_POSITION, moves: [], side, level })}
      >
        Start game
      </button>
    </main>
  )
}

interface PlayGameProps {
  game: ComputerGame
  onChange: (game: ComputerGame) => void
  onReview: () => void
  onNew: () => void
  onBack: () => void
}

function PlayGame({ game, onChange, onReview, onNew, onBack }: PlayGameProps) {
  const [promotion, setPromotion] = useState<MoveInput | null>(null)
  const { engine, error } = useEngine()

  const chess = useMemo(() => replayGame(game), [game])
  const outcome = useMemo(() => outcomeOf(game), [game])
  const last = chess.history({ verbose: true }).at(-1)
  const yourTurn = chess.turn() === game.side
  const previous = takeBack(game)

  const answer = useEffectEvent((uci: string) => {
    const played = playMove(game, {
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    })
    if (played.result === 'played') onChange(played.game)
  })

  useEffect(() => {
    if (!engine || yourTurn || outcome) return
    let changed = false
    const pause = new Promise((resolve) => setTimeout(resolve, THINKING_MS))
    Promise.all([engine.play(chess.fen(), LEVELS[game.level]), pause]).then(([uci]) => {
      if (!changed) answer(uci)
    })
    return () => {
      changed = true
    }
  }, [engine, chess, yourTurn, outcome, game.level])

  function handleMove(move: MoveInput): boolean {
    const played = playMove(game, move)
    if (played.result === 'needsPromotion') setPromotion(move)
    if (played.result === 'played') onChange(played.game)
    return played.result === 'played'
  }

  return (
    <main className="trainer">
      <ScreenHeader
        title="You vs Computer"
        subtitle={`${LEVELS[game.level].name} · You play ${game.side === 'w' ? 'White' : 'Black'}`}
        onBack={onBack}
      />
      <div className="board-area">
        <Board
          fen={chess.fen()}
          orientation={game.side === 'w' ? 'white' : 'black'}
          side={game.side}
          interactive={yourTurn && !outcome && !promotion}
          lastMove={last ? { from: last.from, to: last.to } : null}
          wrongSquare={null}
          hint={null}
          onMove={handleMove}
        />
        {promotion && (
          <PromotionPicker
            side={game.side}
            onPick={(piece) => {
              setPromotion(null)
              handleMove({ ...promotion, promotion: piece })
            }}
            onCancel={() => setPromotion(null)}
          />
        )}
      </div>

      <section className="panel">
        <div role="status">
          <p className="headline">
            {outcome ? resultText(outcome, game.side) : yourTurn ? 'Your move' : 'Thinking…'}
          </p>
          <p className="detail">
            {outcome ? `${outcome.reason}.` : chess.inCheck() ? 'Check.' : '\u00a0'}
          </p>
          {error && <p className="wrong">{error}</p>}
        </div>

        <div className="actions">
          {outcome && game.moves.length > 0 && (
            <button type="button" className="primary wide" onClick={onReview}>
              Review this game
            </button>
          )}
          <button
            type="button"
            disabled={!previous}
            onClick={() => {
              setPromotion(null)
              if (previous) onChange(previous)
            }}
          >
            Take back
          </button>
          {outcome ? (
            <button type="button" onClick={onNew}>
              New game
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (confirm('Resign this game?')) onChange({ ...game, resigned: true })
              }}
            >
              Resign
            </button>
          )}
        </div>
        <MoveList startFen={game.startFen} moves={game.moves} title="Moves" />
      </section>
    </main>
  )
}

function useEngine() {
  const [engine, setEngine] = useState<Engine | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let left = false
    let started: Engine | undefined
    startEngine().then(
      (ready) => {
        if (left) return ready.stop()
        started = ready
        setEngine(ready)
      },
      (reason: Error) => setError(reason.message),
    )
    return () => {
      left = true
      started?.stop()
      setEngine(null)
    }
  }, [])
  return { engine, error }
}

function resultText({ winner }: Outcome, side: Side): string {
  if (!winner) return 'Draw'
  return winner === side ? 'You won' : 'You lost'
}
