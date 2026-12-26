import { on, type Handle } from 'remix/component'
import { stateOf } from '../rules.ts'
import type { Game } from '../rules.ts'
import { allTimeStats, isContest, variantOf, variants } from '../stats.ts'
import type { StatsFilter } from '../stats.ts'
import { averageUnit, localNumber, modeName, percent } from '../format.ts'
import type { Language, Texts } from '../texts.ts'
import { flow, repel } from './cube/compositions.ts'

interface Filter {
  readonly value: StatsFilter
  readonly label: string
}
/** All games, and every kind that was played; only games with the same rules can be compared. */
function filters(played: readonly Game[], texts: Texts): readonly Filter[] {
  return [
    { label: texts.allGames, value: 'all' },
    ...played.map((g) => ({ label: modeName(g, texts), value: variantOf(g) })),
  ]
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
    let played = variants(games.filter((g) => isContest(g) && stateOf(g).winners !== null))
    let options = filters(played, texts)
    // The chosen kind is gone when its last game was deleted.
    let shown = options.some(({ value }) => value === filter) ? filter : 'all'
    let rows = allTimeStats(games, shown)
    // Points and marks can't be averaged together, so "All games" has no average.
    let sample = played.find((g) => variantOf(g) === shown)
    let columns = [...texts.allTimeColumns]
    if (sample) {
      columns.push(texts.averageColumn)
    }
    return (
      <section id="allTime" class="card" mix={flow('var(--spacing-xs)')}>
        <div mix={repel('var(--spacing-s)', { wrap: true })}>
          <h2>{texts.allTime}</h2>
          <select
            id="allTimeMode"
            aria-label={texts.allTimeFilter}
            value={shown}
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
                  {sample && <td>{localNumber(p.average, texts)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p id="allTimeNote" class="hint">
          {rows.length === 0
            ? texts.noGamesYet
            : `${texts.allTimeNote}${sample ? ` ${texts.averageNote(averageUnit(sample, texts))}.` : ''}`}
        </p>
      </section>
    )
  }
}
