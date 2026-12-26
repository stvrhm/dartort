import type { Handle } from 'remix/component'
import { averageFrom, isNotIn, percent } from '../format.ts'
import type { Game } from '../rules.ts'
import { x01Stats } from '../stats.ts'
import type { Language, Texts } from '../texts.ts'

/** What decided a finished game of 301 or its longer versions, player by player. */
export function MatchStats(
  handle: Handle<{ readonly game: Game; readonly language: Language; readonly texts: Texts }>,
) {
  return () => {
    let { game, language, texts } = handle.props
    let columns = [
      texts.playerColumn,
      texts.firstNine,
      texts.checkoutShort,
      texts.finishShort,
      '180',
    ]
    return (
      <table id="matchStats">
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
          {game.names.map((name, i) => {
            let stats = x01Stats([{ game, i }])
            return (
              <tr key={i}>
                <th scope="row">{name}</th>
                <td>
                  {isNotIn(game, stats.points)
                    ? '–'
                    : averageFrom(stats.firstPoints, stats.firstThrown, texts)}
                </td>
                <td>{percent(stats.finished, stats.chances, language)}</td>
                <td>{stats.bestFinish === 0 ? '–' : stats.bestFinish}</td>
                <td>{stats.full180}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    )
  }
}
