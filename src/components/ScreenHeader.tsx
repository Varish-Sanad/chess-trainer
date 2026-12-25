import type { ReactNode } from 'react'

interface ScreenHeaderProps {
  title: string
  subtitle?: string
  /** Left out on the screens in the tab bar. */
  onBack?: () => void
  children?: ReactNode
}

export function ScreenHeader({ title, subtitle, onBack, children }: ScreenHeaderProps) {
  return (
    <header>
      {onBack && (
        <button type="button" className="icon" aria-label="Back" onClick={onBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
      )}
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="detail">{subtitle}</p>}
      </div>
      {children}
    </header>
  )
}
