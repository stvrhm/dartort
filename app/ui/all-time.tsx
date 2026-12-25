import { on, type Handle } from 'remix/component'
import { allTimeStats } from '../rules.ts'
import type { Game, StatsFilter } from '../rules.ts'
import { localNumber } from '../format.ts'
import type { Language, Texts } from '../texts.ts'
import { flow, repel } from './cube/compositions.ts'

interface Filter {
  readonly value: StatsFilter
  readonly label: string
}
function filters(texts: Texts): readonly Filter[] {
  return [
    { label: texts.allGames, value: 'all' },
    { label: texts.statsX01, value: 'x01' },
    { label: 'Half-it', value: 'half' },
    { label: 'Cricket', value: 'cricket' },
  ]
}

function percent(part: number, whole: number, language: Language) {
  return (part / whole).toLocaleString(language, { style: 'percent' })
}

export function AllTime(
  handle: Handle<{
    readonly games: readonly Game[]
    readonly language: Language
    readonly texts: Texts
  }>,
) {
  let filter: StatsFilter = 'all'

  return () => {
    let { games, language, texts } = handle.props
    if (allTimeStats(games, 'all').length === 0) {
      return null
    }
    let options = filters(texts)
    let rows = allTimeStats(games, filter)
    // Points and marks can't be averaged together, so "All games" has no average.
    let withAverage = filter !== 'all'
    let unit = filter === 'cricket' ? texts.averageMarks : texts.averagePoints
    let columns = [...texts.allTimeColumns]
    if (withAverage) {
      columns.push(texts.averageColumn)
    }
    return (
      <section id="allTime" class="card" mix={flow('var(--spacing-xs)')}>
        <div mix={repel('var(--spacing-s)')}>
          <h2>{texts.allTime}</h2>
          <select
            id="allTimeMode"
            aria-label={texts.allTimeFilter}
            value={filter}
            mix={on('change', (event) => {
              let { value } = event.currentTarget
              filter = options.find((option) => option.value === value)?.value ?? 'all'
              handle.update().catch(reportError)
            })}
          >
            {options.map(({ value, label }) => (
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
                  <td>{percent(p.wins, p.played, language)}</td>
                  {withAverage && <td>{localNumber(p.average, texts)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p id="allTimeNote" class="hint">
          {rows.length === 0
            ? texts.noFinishedGames
            : `${texts.allTimeNote}${withAverage ? ` ${texts.averageColumn} = ${unit}.` : ''}`}
        </p>
      </section>
    )
  }
}
