import type { Handle } from 'remix/component'
import { averageOf, hasAverage, shortUnit } from '../format.ts'
import type { Game, GameState } from '../rules.ts'
import type { Texts } from '../texts.ts'

/** A player's average, with what it counts below it when that isn't points. */
export function Average(
  handle: Handle<{
    readonly game: Game
    readonly s: GameState
    readonly i: number
    readonly texts: Texts
  }>,
) {
  return () => {
    let { game, s, i, texts } = handle.props
    let unit = hasAverage(game, s, i) ? shortUnit(game, texts) : ''
    return (
      <span class="avg">
        {texts.average(averageOf(game, s, i, texts))}
        {unit !== '' && <span class="unit"> {unit}</span>}
      </span>
    )
  }
}
