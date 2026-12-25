import { useState, type SubmitEvent } from 'react'
import type { Exercise, Side } from '../core/exercise'
import { importPgn } from '../core/importPgn'
import { PgnInput } from './PgnInput'
import { SideToggle } from './SideToggle'

/** `onImport` returns false when the openings could not be saved. */
export function ImportForm({ onImport }: { onImport: (exercises: Exercise[]) => boolean }) {
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [side, setSide] = useState<Side>('w')
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    try {
      const exercises = importPgn(text, side, name)
      if (!onImport(exercises)) {
        setMessage({ text: 'Not saved: this browser’s storage is full or blocked.', error: true })
        return
      }
      const count = exercises.length === 1 ? '1 opening' : `${exercises.length} openings`
      setMessage({ text: `Added ${count} to your saved openings.`, error: false })
      setText('')
      setName('')
    } catch (error) {
      setMessage({ text: (error as Error).message, error: true })
    }
  }

  return (
    <form className="import" onSubmit={handleSubmit}>
      <PgnInput text={text} placeholder="1. e4 e5 (1... c5 2. Nf3) 2. Nf3" onChange={setText} />
      <label>
        Name (optional)
        <input type="text" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <div className="row">
        <span className="detail">Play as</span>
        <SideToggle side={side} onChange={setSide} />
      </div>
      <button type="submit" className="primary">Import PGN</button>
      <p role="status" className={message?.error ? 'wrong' : 'detail'}>
        {message?.text}
      </p>
    </form>
  )
}
