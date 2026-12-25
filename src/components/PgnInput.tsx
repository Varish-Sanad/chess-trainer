import type { ChangeEvent } from 'react'

interface PgnInputProps {
  text: string
  placeholder: string
  onChange: (text: string) => void
}

/** Paste a PGN, or fill the box from a file. */
export function PgnInput({ text, placeholder, onChange }: PgnInputProps) {
  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Clearing the input lets the same file be chosen again after editing it.
    event.target.value = ''
    if (file) onChange(await file.text())
  }

  return (
    <>
      <label>
        PGN text
        <textarea
          rows={6}
          required
          spellCheck={false}
          placeholder={placeholder}
          value={text}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <label>
        Or choose a file
        {/* No `accept`: iOS can grey out .pgn files when it is set. */}
        <input type="file" onChange={readFile} />
      </label>
    </>
  )
}
