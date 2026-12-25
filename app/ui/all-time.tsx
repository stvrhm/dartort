import { on, type Handle } from 'remix/component'
import { allTimeStats } from '../rules.ts'
import type { Game, StatsFilter } from '../rules.ts'
import { flow, repel } from './cube/compositions.ts'

const FILTERS: readonly { readonly value: StatsFilter; readonly label: string }[] = [
  { label: 'All games', value: 'all' },
  { label: '301 and 501', value: 'x01' },
  { label: 'Half-it', value: 'half' },
  { label: 'Cricket', value: 'cricket' },
]

const PERCENT = 100
function percent(part: number, whole: number) {
  return `${((part / whole) * PERCENT).toFixed(0)}%`
}

export function AllTime(handle: Handle<{ readonly games: readonly Game[] }>) {
  let filter: StatsFilter = 'all'

  return () => {
    let { games } = handle.props
    if (allTimeStats(games, 'all').length === 0) {
      return null
    }
    let rows = allTimeStats(games, filter)
    // Points and marks can't be averaged together, so "All games" has no average.
    let withAverage = filter !== 'all'
    let unit = filter === 'cricket' ? 'marks' : 'points'
    let columns = ['Player', 'Wins', 'Played', 'Win %']
    if (withAverage) {
      columns.push('Avg')
    }
    return (
      <section id="allTime" class="card" mix={flow('var(--spacing-xs)')}>
        <div mix={repel('var(--spacing-s)')}>
          <h2>All-time leaderboard</h2>
          <select
            id="allTimeMode"
            aria-label="Games in the leaderboard"
            value={filter}
            mix={on('change', (event) => {
              let { value } = event.currentTarget
              filter = FILTERS.find((option) => option.value === value)?.value ?? 'all'
              handle.update().catch(reportError)
            })}
          >
            {FILTERS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {rows.length > 0 && (
          <table id="allTimeTable">
            <thead>
              <tr>
                {columns.map((title) => (
                  <th key={title} scope="col">
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.name.trim().toLowerCase()}>
                  <th scope="row">
                    <span class="rank">{p.rank}.</span> {p.name}
                  </th>
                  <td>{p.wins}</td>
                  <td>{p.played}</td>
                  <td>{percent(p.wins, p.played)}</td>
                  {withAverage && <td>{p.average}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p id="allTimeNote" class="hint">
          {rows.length === 0
            ? 'No finished games of this type yet.'
            : `Counts finished games with two or more players.${withAverage ? ` Avg = ${unit} per three darts.` : ''}`}
        </p>
      </section>
    )
  }
}
