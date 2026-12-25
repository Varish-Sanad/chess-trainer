import { DEFAULT_POSITION } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { Explorer, type ExplorerState } from './components/Explorer'
import { Games } from './components/Games'
import { Home } from './components/Home'
import { Openings } from './components/Openings'
import { Play } from './components/Play'
import { Practice } from './components/Practice'
import { Puzzles } from './components/Puzzles'
import { Reviewing } from './components/Reviewing'
import { ReviewReport } from './components/ReviewReport'
import { TabBar } from './components/TabBar'
import { Trainer } from './components/Trainer'
import type { Exercise, Side } from './core/exercise'
import { buildExplorer, openingPath } from './core/explorer'
import { splitMoves, type Opening } from './core/openings'
import type { PgnGame } from './core/pgn'
import { outcomeOf, toPgnGame, type ComputerGame } from './core/play'
import type { Puzzle } from './core/puzzles'
import { guessSide, practiceItems, type GameReview, type PracticeItem } from './core/review'
import { italianGame } from './data/italian'
import { loadOpenings, type OpeningBook } from './data/loadOpenings'
import {
  loadExercises,
  loadGame,
  loadLastExercise,
  loadReviews,
  loadSolved,
  saveExercises,
  saveGame,
  saveLastExercise,
  saveReviews,
} from './data/storage'
import { useRoute } from './router'

const BUILT_IN = [italianGame]
const MAX_REVIEWS = 30

export default function App() {
  const { route, navigate, replace, goBack } = useRoute()

  const [openings, setOpenings] = useState<OpeningBook | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [explorer, setExplorer] = useState<ExplorerState>({ path: [], choices: {}, side: 'w' })
  const [saved, setSaved] = useState(loadExercises)
  const [current, setCurrent] = useState(loadLastExercise)

  const [firstPuzzle, setFirstPuzzle] = useState<Puzzle | null>(null)
  /** What to practice: one review's mistakes or, when null, everyone's, and where to start. */
  const [practice, setPractice] = useState<{ reviewId: string | null; firstId: string | null }>({
    reviewId: null,
    firstId: null,
  })

  const [game, setGame] = useState(loadGame)
  const [reviews, setReviews] = useState(loadReviews)
  const [openReviewId, setOpenReviewId] = useState<string | null>(null)
  const [toReview, setToReview] = useState<{ game: PgnGame; side?: Side } | null>(null)

  useEffect(() => {
    loadOpenings().then(setOpenings, () => setLoadFailed(true))
  }, [])

  const explorerRoot = useMemo(() => openings && buildExplorer(openings.list), [openings])

  const mistakes = useMemo(() => reviews.flatMap(practiceItems), [reviews])
  const solved = loadSolved('mistakes')
  const mistakesLeft = mistakes.filter((item) => !solved.has(item.id))

  // After a reload no review is open, so fall back to the newest.
  const openReview = reviews.find((review) => review.id === openReviewId) ?? reviews[0]

  function updateSaved(next: Exercise[]): boolean {
    if (!saveExercises(next)) return false
    setSaved(next)
    return true
  }

  function deleteSaved(exercise: Exercise) {
    if (!updateSaved(saved.filter((other) => other !== exercise))) return
    if (current?.id !== exercise.id) return
    setCurrent(null)
    saveLastExercise(null)
  }

  function train(exercise: Exercise) {
    setCurrent(exercise)
    saveLastExercise(exercise)
    navigate('train')
  }

  function explore(path: string[], side = explorer.side) {
    setExplorer({ path, choices: {}, side })
    navigate('explore')
  }

  function practiceMistakes(reviewId: string | null, first?: PracticeItem) {
    setPractice({ reviewId, firstId: first?.id ?? null })
    navigate('practice')
  }

  function updateGame(next: ComputerGame | null) {
    setGame(next)
    saveGame(next)
  }

  /** Starts from a position reached elsewhere, against the level played last. */
  function playFrom(startFen: string, moves: string[], side: Side) {
    const unfinished = game && game.moves.length > 0 && !outcomeOf(game)
    if (unfinished && !confirm('This replaces your unfinished game against the computer.')) return
    updateGame({ startFen, moves, side, level: game?.level ?? 1 })
    navigate('play')
  }

  function startReview(played: PgnGame, side?: Side) {
    setToReview({ game: played, side })
    navigate('reviewing')
  }

  /** Newest first. The oldest are dropped, so storage can't fill up. */
  function updateReviews(next: GameReview[]) {
    const kept = next.slice(0, MAX_REVIEWS)
    setReviews(kept)
    saveReviews(kept)
  }

  function showReport(review: GameReview) {
    setOpenReviewId(review.id)
    navigate('report')
  }

  if (route === 'train' && current) {
    return (
      <Trainer
        key={current.id}
        exercise={current}
        openings={openings}
        onBack={goBack}
        onPlayOn={(sans) => playFrom(current.startFen, sans, current.side)}
      />
    )
  }
  if (route === 'explore' && explorerRoot) {
    return (
      <Explorer
        root={explorerRoot}
        state={explorer}
        onChange={setExplorer}
        onBack={goBack}
        onTrain={train}
        onSave={(exercise) => {
          const others = saved.filter(
            ({ name, side }) => name !== exercise.name || side !== exercise.side,
          )
          return updateSaved([exercise, ...others])
        }}
      />
    )
  }
  if (route === 'practice') {
    const { reviewId, firstId } = practice
    const source = reviews.find((review) => review.id === reviewId)
    return (
      <Practice
        items={source ? practiceItems(source) : mistakes}
        firstId={firstId}
        onReview={() => navigate('games')}
        onBack={goBack}
      />
    )
  }
  if (route === 'play') {
    return (
      <Play
        game={game}
        onChange={updateGame}
        onReview={(played) => startReview(toPgnGame(played), played.side)}
        onBack={goBack}
      />
    )
  }
  if (route === 'reviewing' && toReview) {
    return (
      <Reviewing
        game={toReview.game}
        onDone={(review) => {
          const side = toReview.side ?? guessSide(review.white, review.black, reviews)
          updateReviews([{ ...review, side }, ...reviews])
          setOpenReviewId(review.id)
          replace('report')
        }}
        onBack={goBack}
      />
    )
  }
  if (route === 'report' && openReview) {
    const { startFen, side } = openReview
    const path = explorerRoot && startFen === DEFAULT_POSITION
      ? openingPath(explorerRoot, openReview.moves.map((move) => move.san))
      : []
    return (
      <ReviewReport
        key={openReview.id}
        review={openReview}
        onSideChange={(next) =>
          updateReviews(
            reviews.map((review) => (review === openReview ? { ...review, side: next } : review)),
          )
        }
        onPractice={() => practiceMistakes(openReview.id)}
        onStudyOpening={path.length > 0 ? () => explore(path, side) : undefined}
        onPlayFrom={(sans) => playFrom(startFen, sans, side)}
        onBack={goBack}
      />
    )
  }
  if (route === 'puzzles' || route === 'solve') {
    return (
      <>
        <Puzzles
          solving={route === 'solve'}
          first={firstPuzzle}
          mistakesLeft={mistakesLeft.length}
          mistakeCount={mistakes.length}
          onMistakes={() => (mistakes.length > 0 ? practiceMistakes(null) : navigate('games'))}
          onSolve={() => navigate('solve')}
          onBack={goBack}
        />
        {route === 'puzzles' && <TabBar current="puzzles" onOpen={navigate} />}
      </>
    )
  }
  // The rest have a tab. A screen that lost its content in a reload falls back to its section.
  if (route === 'openings' || route === 'explore' || route === 'train') {
    return (
      <>
        <Openings
          openings={openings?.list ?? null}
          loadFailed={loadFailed}
          query={query}
          builtIn={BUILT_IN}
          saved={saved}
          onSearch={setQuery}
          onExplore={(opening?: Opening) => {
            if (opening) explore(splitMoves(opening.pgn))
            else navigate('explore')
          }}
          onTrain={train}
          onAdd={(exercises) => updateSaved([...exercises, ...saved])}
          onDelete={deleteSaved}
        />
        <TabBar current="openings" onOpen={navigate} />
      </>
    )
  }
  if (route !== 'home') {
    return (
      <>
        <Games
          game={game}
          reviews={reviews}
          onPlay={() => navigate('play')}
          onReview={startReview}
          onOpen={showReport}
        />
        <TabBar current="games" onOpen={navigate} />
      </>
    )
  }
  return (
    <>
      <Home
        mistake={mistakesLeft[0]}
        lastExercise={current}
        game={game}
        lastReview={reviews[0]}
        onMistake={(item) => practiceMistakes(null, item)}
        onPuzzle={(puzzle) => {
          setFirstPuzzle(puzzle)
          navigate('solve')
        }}
        onTrain={train}
        onOpenings={() => navigate('openings')}
        onPlay={() => navigate('play')}
        onReport={showReport}
        onGames={() => navigate('games')}
      />
      <TabBar current="home" onOpen={navigate} />
    </>
  )
}
