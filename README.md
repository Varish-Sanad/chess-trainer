# Chess Trainer

A web app for learning chess: play, review your games, fix your mistakes and study openings. React, TypeScript and Vite, with no backend. Everything you do is stored on your own device.

**Open it: https://varish-sanad.github.io/chess-trainer/**. On an iPhone, open it in Safari and choose Share, then Add to Home Screen.

```bash
npm install
npm run dev
npm test
npm run engine     # download Stockfish again into public/stockfish
npm run phone      # serve on the home network, to open on a phone
npm run openings   # refresh src/data/openings.json
npm run puzzles -- 1000 1600 3000   # new puzzles: min rating, max rating, count
```

## Screens

- **Home**: one position to solve (your newest mistake first), then what to carry on with
- **Openings**: search, explore move by move, saved openings
- **Puzzles**: mistakes from your games, and the puzzle library by theme
- **Games**: play the computer, review games

They form a loop: play, review, fix the mistakes, study the opening, play on from it.

## Layout

- `src/core/`: exercise model and training logic in plain TypeScript, no React
- `src/data/`: built-in exercises, opening names, browser storage
- `src/components/`: UI

Opening names come from [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) and puzzles from the [Lichess database](https://database.lichess.org/) (both CC0).

Game review and the computer opponent run [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19 in the browser. It is GPL-3.0 licensed; see `public/stockfish/LICENSE.txt`. The files are unmodified from [release v19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2), where their source code is.

Every push to `main` runs the checks and publishes the app to GitHub Pages.

## Roadmap

- [x] Phase 1: playable trainer with one Italian Game line
- [x] Phase 2: PGN import, opening names, search, browsing by moves, transpositions
- [ ] Phase 3: spaced repetition and stats (skipped for now)
- [x] Phase 4: Lichess puzzles
- [x] Phase 5: game review with Stockfish, and exercises from my own mistakes
- [x] Play the computer, and one connected set of screens
