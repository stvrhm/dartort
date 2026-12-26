import type { Handle } from 'remix/component'
import { BULL, CRICKET_NUMBERS, HITS_TO_CLOSE, cricketNeeds, cricketStatus } from '../rules.ts'
import type { CricketState } from '../rules.ts'
import { averageOf } from '../format.ts'
import type { Texts } from '../texts.ts'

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

/** The current player's numbers, and what they still need to win. */
export function Tally(
  handle: Handle<{
    readonly s: CricketState
    readonly cutThroat: boolean
    readonly texts: Texts
  }>,
) {
  return () => {
    let { s, cutThroat, texts } = handle.props
    let p = s.player
    let { numbers, points } = cricketNeeds(s, p, cutThroat)
    let steps: string[] = []
    if (numbers > 0) {
      steps.push(texts.closeMore(numbers))
    }
    if (points > 0) {
      steps.push(texts.makeUp(points))
    }
    return (
      <>
        <div id="tally" role="list" aria-label={texts.tally}>
          {CRICKET_NUMBERS.map((n) => {
            let hits = s.marks[p][n]
            let status = cricketStatus(s, p, n)
            let left = HITS_TO_CLOSE - hits
            let [state, spoken] = {
              done: [texts.statusDone, texts.statusDoneSpoken],
              open: [texts.statusOpen(left), texts.statusOpenSpoken(left)],
              scoring: [
                `+${n}`,
                cutThroat ? texts.statusScoringSpokenCutThroat(n) : texts.statusScoringSpoken(n),
              ],
            }[status]
            return (
              <div
                key={n}
                class={status}
                role="listitem"
                aria-label={`${numberName(n, texts)}: ${spoken}`}
              >
                <span class="num">{numberName(n, texts)}</span>
                <span class="mark">{MARKS[hits]}</span>
                <span class="state">{state}</span>
              </div>
            )
          })}
        </div>
        <p id="need">{s.winners ? '' : texts.toWin(steps)}</p>
      </>
    )
  }
}

/** Everyone's marks and points. */
export function MarksTable(
  handle: Handle<{
    readonly s: CricketState
    readonly players: readonly ListedPlayer[]
    readonly texts: Texts
  }>,
) {
  return () => {
    let { s, players, texts } = handle.props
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
                <span class="avg">{texts.average(averageOf(s, i, texts))}</span>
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
