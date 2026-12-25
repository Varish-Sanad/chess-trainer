import { useCallback, useEffect, useState } from 'react'

/** The screens in the tab bar. */
const TABS = ['home', 'openings', 'puzzles', 'games'] as const
const ROUTES = [
  ...TABS, 'explore', 'train', 'solve', 'practice', 'play', 'reviewing', 'report',
] as const
export type Tab = (typeof TABS)[number]
export type Route = (typeof ROUTES)[number]

/**
 * Keeps the current screen in the URL hash, so the browser's back button and the iPhone
 * swipe-back gesture move between screens instead of leaving the app.
 */
export function useRoute() {
  const [route, setRoute] = useState(readRoute)

  useEffect(() => {
    const update = () => setRoute(readRoute())
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])

  const navigate = useCallback((next: Route) => {
    history.pushState({ depth: depth() + 1 }, '', `#${next}`)
    setRoute(next)
    window.scrollTo(0, 0)
  }, [])

  /** Like `navigate`, but going back skips the screen being left. */
  const replace = useCallback((next: Route) => {
    history.replaceState({ depth: depth() }, '', `#${next}`)
    setRoute(next)
    window.scrollTo(0, 0)
  }, [])

  const goBack = useCallback(() => {
    if (depth() > 0) {
      history.back()
      return
    }
    // Opened directly on this screen, so there is nothing of ours to go back to.
    history.replaceState({ depth: 0 }, '', '#home')
    setRoute('home')
  }, [])

  return { route, navigate, replace, goBack }
}

function readRoute(): Route {
  const name = location.hash.slice(1)
  return ROUTES.find((route) => route === name) ?? 'home'
}

/** How many screens deep the user has navigated within the app. */
function depth(): number {
  return history.state?.depth ?? 0
}
