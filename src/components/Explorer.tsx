import { Chess, type Square } from 'chess.js'
import { useMemo, useState } from 'react'
import type { Exercise, Side } from '../core/exercise'
import {
  choiceAt,
  countLines,
  formatMoves,
  isUserTurn,
  nodeAt,
  openingAhead,
  trainingMoves,
  type Choices,
  type ExplorerNode,
} from '../core/explorer'
import type { MoveInput } from '../core/trainer'
import { Board } from './Board'
import { ScreenHeader } from './ScreenHeader'
import { SideToggle } from './SideToggle'

export interface ExplorerState {
  path: string[]
  choices: Choices
  side: Side
}

interface ExplorerProps {
  root: ExplorerNode
  state: ExplorerState
  onChange: (state: ExplorerState) => void
  onBack: () => void
  onTrain: (exercise: Exercise) => void
  /** Returns false when the line could not be saved. */
  onSave: (exercise: Exercise) => boolean
}

export function Explorer({ root, state, onChange, onBack, onTrain, onSave }: ExplorerProps) {
  const { path, choices, side } = state
  const [message, setMessage] = useState('')

  const node = nodeAt(root, path) ?? root
  const userTurn = isUserTurn(path, side)
  const picked = choiceAt(node, path, choices, side)
  const opponent = side === 'w' ? 'Black' : 'White'

  const chess = new Chess()
  for (const san of path) chess.move(san)
  const last = chess.history({ verbose: true }).at(-1)

  const moves = useMemo(() => trainingMoves(root, path, choices, side), [root, path, choices, side])
  const lineCount = countLines(moves)
  // As Black, a first move by White alone leaves nothing to answer.
  const trainable = side === 'w' ? moves.length > 0 : moves.some((move) => move.children.length > 0)

  function change(next: Partial<ExplorerState>) {
    setMessage('')
    onChange({ ...state, ...next })
  }

  function pick(san: string) {
    let next = [san]
    if (!userTurn) {
      next = picked.includes(san) ? picked.filter((other) => other !== san) : [...picked, san]
    }
    change({ choices: { ...choices, [path.join(' ')]: next } })
  }

  /** Playing your own move also makes it your pick. */
  function stepInto(san: string) {
    change({
      path: [...path, san],
      choices: userTurn ? { ...choices, [path.join(' ')]: [san] } : choices,
    })
  }

  function handleBoardMove({ from, to }: MoveInput): boolean {
    const sans = chess
      .moves({ square: from as Square, verbose: true })
      .filter((move) => move.to === to)
      .map((move) => move.san)
    const child = node.children.find((other) => sans.includes(other.san))
    if (child) stepInto(child.san)
    else if (sans.length > 0) setMessage(`No named opening plays ${sans[0]} here.`)
    return child !== undefined
  }

  function makeExercise(): Exercise {
    const name = node.opening?.name ?? openingAhead(node)?.name
    return {
      id: `browse-${Date.now()}`,
      type: 'opening',
      name: path.length > 0 ? `${name} (${formatMoves(path)})` : `All openings as ${side === 'w' ? 'White' : 'Black'}`,
      startFen: new Chess().fen(),
      side,
      moves,
    }
  }

  return (
    <main className="trainer browse">
      <ScreenHeader title="Explore" onBack={onBack}>
        <SideToggle side={side} onChange={(next) => change({ side: next, choices: {} })} />
      </ScreenHeader>

      <Board
        fen={chess.fen()}
        orientation={side === 'w' ? 'white' : 'black'}
        side={chess.turn()}
        interactive={node.children.length > 0}
        lastMove={last ? { from: last.from, to: last.to } : null}
        wrongSquare={null}
        hint={null}
        onMove={handleBoardMove}
      />

      <section className="panel">
        <div className="row">
          <div role="status">
            <p className="headline">{path.length > 0 ? nodeName(node) : 'Starting position'}</p>
            {path.length > 0 && <p className="detail">({formatMoves(path)})</p>}
            {message && <p className="message">{message}</p>}
          </div>
          {path.length > 0 && (
            <div className="row">
              <button type="button" onClick={() => change({ path: path.slice(0, -1) })}>
                Undo
              </button>
              <button type="button" onClick={() => change({ path: [] })}>
                Reset
              </button>
            </div>
          )}
        </div>

        {node.children.length === 0 ? (
          <p className="detail">No named openings go further than this.</p>
        ) : (
          <div>
            <h2>{userTurn ? 'Your move' : `${opponent} can play`}</h2>
            <p className="detail">
              {userTurn
                ? 'Choose the move you want to learn.'
                : 'Tick the replies you want to face.'}{' '}
              Tap a name to look further.
            </p>
          </div>
        )}
        <ul className="lines replies">
          {node.children.map((child) => (
            <li key={child.san}>
              <button type="button" onClick={() => stepInto(child.san)}>
                <span>{nodeName(child)}</span>
                <span className="detail">({formatMoves([...path, child.san])})</span>
              </button>
              <label>
                <input
                  type={userTurn ? 'radio' : 'checkbox'}
                  name="picked-move"
                  aria-label={`${userTurn ? 'Learn' : 'Face'} ${child.san}`}
                  checked={picked.includes(child.san)}
                  onChange={() => pick(child.san)}
                />
              </label>
            </li>
          ))}
        </ul>

        <div className="bottom-bar">
          <button
            type="button"
            disabled={!trainable}
            onClick={() =>
              setMessage(
                onSave(makeExercise())
                  ? 'Added to your saved openings.'
                  : 'Not saved: this browser’s storage is full or blocked.',
              )
            }
          >
            Save
          </button>
          <button
            type="button"
            className="primary"
            disabled={!trainable}
            onClick={() => onTrain(makeExercise())}
          >
            Train {lineCount} {lineCount === 1 ? 'line' : 'lines'}
          </button>
        </div>
      </section>
    </main>
  )
}

function nodeName(node: ExplorerNode): string {
  return node.opening?.name ?? `Toward ${openingAhead(node)?.name}`
}
