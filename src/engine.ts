import type { LEVELS } from './core/play'
import type { Analyze } from './core/review'
import { parseInfo, type EngineLine } from './core/uci'

const ENGINE_URL = `${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`

export interface Engine {
  analyze: Analyze
  /** Picks a move the way a player of this level would, in UCI form. */
  play: (fen: string, level: (typeof LEVELS)[number]) => Promise<string>
  stop: () => void
}

/** Runs Stockfish in a web worker, so the page stays responsive while it thinks. */
export async function startEngine(): Promise<Engine> {
  const worker = new Worker(ENGINE_URL)
  let previous: Promise<unknown> = Promise.resolve()

  /** Waits its turn, because replies don't say which question they answer. */
  function ask(commands: string[], end: string): Promise<string[]> {
    const answer = previous.then(() => send(commands, end))
    previous = answer.catch(() => {})
    return answer
  }

  /** Sends commands and collects the replies up to the one starting with `end`. */
  function send(commands: string[], end: string): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const replies: string[] = []
      worker.onmessage = ({ data }) => {
        const reply = String(data)
        replies.push(reply)
        if (reply.startsWith(end)) resolve(replies)
      }
      worker.onerror = () => reject(new Error('The chess engine could not be started.'))
      for (const command of commands) worker.postMessage(command)
    })
  }

  await ask(['uci'], 'uciok')
  await ask(['ucinewgame', 'isready'], 'readyok')

  return {
    async analyze(fen, { lines, nodes }) {
      const replies = await ask(
        [`setoption name MultiPV value ${lines}`, `position fen ${fen}`, `go nodes ${nodes}`],
        'bestmove',
      )
      // Later messages come from deeper searches, so they replace earlier ones.
      const best: EngineLine[] = []
      for (const reply of replies) {
        const info = parseInfo(reply)
        if (info) best[info.rank - 1] = info.line
      }
      return best.filter(Boolean)
    },
    async play(fen, { skill, depth }) {
      const replies = await ask(
        [
          `setoption name Skill Level value ${skill}`,
          `position fen ${fen}`,
          `go depth ${depth} movetime 1500`,
        ],
        'bestmove',
      )
      return replies[replies.length - 1].split(' ')[1]
    },
    stop: () => worker.terminate(),
  }
}
