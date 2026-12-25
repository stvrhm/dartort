import type { Handle } from 'remix/component'
import {
  BULL,
  CRICKET_NUMBERS,
  HITS_TO_CLOSE,
  averageText,
  cricketNeeds,
  cricketStatus,
} from '../rules.ts'
import type { CricketState } from '../rules.ts'

/** A player as listed on screen. Active is whoever throws now or, at the end, whoever won. */
export interface ListedPlayer {
  readonly i: number
  readonly name: string
  readonly active: boolean
}

const MARKS = ['', '/', 'X', 'Ⓧ']
function numberName(n: number) {
  return n === BULL ? 'Bull' : String(n)
}

/** The current player's numbers, and what they still need to win. */
export function Tally(handle: Handle<{ readonly s: CricketState; readonly cutThroat: boolean }>) {
  return () => {
    let { s, cutThroat } = handle.props
    let p = s.player
    let { numbers, points } = cricketNeeds(s, p, cutThroat)
    let steps: string[] = []
    if (numbers > 0) {
      steps.push(`close ${numbers} more`)
    }
    if (points > 0) {
      steps.push(`make up ${points} points`)
    }
    return (
      <>
        <div id="tally" role="list" aria-label="Your numbers">
          {CRICKET_NUMBERS.map((n) => {
            let hits = s.marks[p][n]
            let status = cricketStatus(s, p, n)
            let [state, spoken] = {
              done: ['done', 'closed, no more points'],
              open: [`${HITS_TO_CLOSE - hits} to go`, `${HITS_TO_CLOSE - hits} more to close`],
              scoring: [
                `+${n}`,
                `closed, each hit ${cutThroat ? 'gives opponents' : 'scores'} ${n}`,
              ],
            }[status]
            return (
              <div
                key={n}
                class={status}
                role="listitem"
                aria-label={`${numberName(n)}: ${spoken}`}
              >
                <span class="num">{numberName(n)}</span>
                <span class="mark">{MARKS[hits]}</span>
                <span class="state">{state}</span>
              </div>
            )
          })}
        </div>
        <p id="need">{s.winners ? '' : `To win: ${steps.join(' and ')}`}</p>
      </>
    )
  }
}

/** Everyone's marks and points. */
export function MarksTable(
  handle: Handle<{ readonly s: CricketState; readonly players: readonly ListedPlayer[] }>,
) {
  return () => {
    let { s, players } = handle.props
    return (
      <table id="marks">
        <thead>
          <tr>
            {['Player', ...CRICKET_NUMBERS.map(numberName), 'Pts'].map((title) => (
              <th key={title} scope="col">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {players.map(({ i, name, active }) => (
            <tr key={i} class={active ? 'active' : ''} aria-current={active ? 'true' : undefined}>
              <th scope="row">
                {name}
                <span class="avg">avg {averageText(s, i)}</span>
              </th>
              {CRICKET_NUMBERS.map((n) => {
                let hits = s.marks[i][n]
                return (
                  <td key={n}>
                    <span
                      role="img"
                      aria-label={hits === HITS_TO_CLOSE ? 'closed' : `${hits} of 3`}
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
