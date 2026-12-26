import type { Handle } from 'remix/component'
import { BULL, CRICKET_NUMBERS, HITS_TO_CLOSE, cricketNeeds, cricketStatus } from '../rules.ts'
import type { CricketState, Game } from '../rules.ts'
import type { Texts } from '../texts.ts'
import { Average } from './average.tsx'

/** A player as listed on screen. Active is whoever throws now or, at the end, whoever won. */
export interface ListedPlayer {
  readonly i: number
  readonly name: string
  readonly active: boolean
  /** Legs and sets won; empty in a game of one leg. */
  readonly won: string
}

const MARKS = ['', '/', 'X', 'Ⓧ']
function numberName(n: number, texts: Texts) {
  return n === BULL ? texts.bull : String(n)
}

interface NumberProps {
  readonly s: CricketState
  readonly n: number
  readonly cutThroat: boolean
  readonly texts: Texts
}
/** How the current player stands on a number, in marks and words. */
export function numberStatus({ s, n, cutThroat, texts }: NumberProps) {
  let hits = s.marks[s.player][n]
  let status = cricketStatus(s, s.player, n)
  let left = HITS_TO_CLOSE - hits
  let [state, spoken] = {
    done: [texts.statusDone, texts.statusDoneSpoken],
    open: [texts.statusOpen(left), texts.statusOpenSpoken(left)],
    scoring: [
      `+${n}`,
      cutThroat ? texts.statusScoringSpokenCutThroat(n) : texts.statusScoringSpoken(n),
    ],
  }[status]
  return { mark: MARKS[hits], name: numberName(n, texts), spoken, state, status }
}

/** The current player's numbers. */
export function Tally(
  handle: Handle<{
    readonly s: CricketState
    readonly cutThroat: boolean
    readonly texts: Texts
  }>,
) {
  return () => {
    let { s, cutThroat, texts } = handle.props
    return (
      <div id="tally" role="list" aria-label={texts.tally}>
        {CRICKET_NUMBERS.map((n) => {
          let { mark, name, spoken, state, status } = numberStatus({ cutThroat, n, s, texts })
          return (
            <div key={n} class={status} role="listitem" aria-label={`${name}: ${spoken}`}>
              <span class="num">{name}</span>
              <span class="mark">{mark}</span>
              <span class="state">{state}</span>
            </div>
          )
        })}
      </div>
    )
  }
}

/** What the current player still needs to win. */
export function needText(s: CricketState, cutThroat: boolean, texts: Texts) {
  let { numbers, points } = cricketNeeds(s, s.player, cutThroat)
  let steps: string[] = []
  if (numbers > 0) {
    steps.push(texts.closeMore(numbers))
  }
  if (points > 0) {
    steps.push(texts.makeUp(points))
  }
  return s.winners ? '' : texts.toWin(steps)
}

/** Everyone's marks and points. */
export function MarksTable(
  handle: Handle<{
    readonly game: Game
    readonly s: CricketState
    readonly players: readonly ListedPlayer[]
    readonly texts: Texts
  }>,
) {
  return () => {
    let { game, s, players, texts } = handle.props
    return (
      <table id="marks">
        <thead>
          <tr>
            {[
              texts.playerColumn,
              ...CRICKET_NUMBERS.map((n) => numberName(n, texts)),
              texts.pointsColumn,
            ].map((title) => (
              <th key={title} scope="col">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {players.map(({ i, name, won, active }) => (
            <tr key={i} class={active ? 'active' : ''} aria-current={active ? 'true' : undefined}>
              <th scope="row">
                {name}
                {won !== '' && <span class="won">{won}</span>}
                <Average game={game} s={s} i={i} texts={texts} />
              </th>
              {CRICKET_NUMBERS.map((n) => {
                let hits = s.marks[i][n]
                return (
                  <td key={n}>
                    <span
                      role="img"
                      aria-label={
                        hits === HITS_TO_CLOSE
                          ? texts.markClosed
                          : texts.markCount(hits, HITS_TO_CLOSE)
                      }
                    >
                      {MARKS[hits]}
                    </span>
                  </td>
                )
              })}
              <td>{s.scores[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }
}
