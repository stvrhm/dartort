import { on } from 'remix/component'
import type { Handle } from 'remix/component'
import { averageFrom, averageUnit, localNumber, modeName, percent } from '../format.ts'
import { hasLegs, startScoreOf, stateOf } from '../rules.ts'
import type { Game } from '../rules.ts'
import { finishedPlayers, playerKey, resultsOf, variantOf, variants, x01Stats } from '../stats.ts'
import type { PlayerResult } from '../stats.ts'
import type { Language, Texts } from '../texts.ts'
import { flow, grid } from './cube/compositions.ts'
import { Trend } from './trend.tsx'

interface Figure {
  readonly title: string
  readonly value: string
  readonly detail?: string
}

function valueTitle(g: Game, texts: Texts) {
  if (hasLegs(g.mode ?? '301')) {
    return texts.valueAverage
  }
  if (g.mode === 'clock') {
    return texts.valueDarts
  }
  return g.mode === 'ladder' ? texts.valueLadder : texts.valuePoints
}

function x01Figures(
  results: readonly PlayerResult[],
  language: Language,
  texts: Texts,
): readonly Figure[] {
  let stats = x01Stats(results)
  return [
    { title: texts.valueAverage, value: averageFrom(stats.points, stats.thrown, texts) },
    { title: texts.firstNine, value: averageFrom(stats.firstPoints, stats.firstThrown, texts) },
    {
      detail: texts.chances(stats.finished, stats.chances),
      title: texts.checkouts,
      value: percent(stats.finished, stats.chances, language),
    },
    { title: texts.bestFinish, value: stats.bestFinish === 0 ? '–' : String(stats.bestFinish) },
    {
      title: texts.bestLeg,
      value: stats.bestLeg === null ? '–' : texts.dartsCount(stats.bestLeg),
    },
    { title: '180', value: String(stats.full180) },
    { title: '140+', value: String(stats.from140) },
    { title: '100+', value: String(stats.from100) },
  ]
}

function figures(
  sample: Game,
  results: readonly PlayerResult[],
  language: Language,
  texts: Texts,
): readonly Figure[] {
  let games = [
    { title: texts.gamesPlayed, value: String(results.length) },
    // Alone, every finished game would be a win.
    {
      title: texts.gamesWon,
      value: String(results.filter(({ game, won }) => won && game.names.length > 1).length),
    },
  ]
  if (startScoreOf(sample) !== undefined) {
    return [...x01Figures(results, language, texts), ...games]
  }
  let values = results.map(({ value }) => value)
  let best = sample.mode === 'clock' ? Math.min(...values) : Math.max(...values)
  let total = 0
  for (let value of values) {
    total += value
  }
  return [
    { title: texts.best, value: valueText(sample, best, texts) },
    { title: texts.valueAverage, value: localNumber((total / values.length).toFixed(1), texts) },
    ...games,
  ]
}

/** Averages have a decimal; scores and darts are whole. */
function valueText(sample: Game, value: number, texts: Texts) {
  return hasLegs(sample.mode ?? '301') ? localNumber(value.toFixed(1), texts) : String(value)
}

/** One player's figures in one kind of game, and how they changed. */
export function StatsPage(
  handle: Handle<{
    readonly games: readonly Game[]
    readonly language: Language
    readonly texts: Texts
  }>,
) {
  let chosenPlayer = ''
  let chosenVariant = ''
  function update() {
    handle.update().catch(reportError)
  }

  return () => {
    let { games, language, texts } = handle.props
    let finished = games.filter((g) => stateOf(g).winners)
    let players = finishedPlayers(finished)
    let player = players.find((name) => playerKey(name) === chosenPlayer) ?? players.at(0)
    if (player === undefined) {
      return (
        <section id="statsCard" class="card" mix={flow('var(--spacing-s)')}>
          <h2>{texts.statsPage}</h2>
          <p class="hint">{texts.noStats}</p>
        </section>
      )
    }
    // Only kinds this player has a result in.
    let played = variants(finished).filter(
      (g) => resultsOf(finished, player, variantOf(g)).length > 0,
    )
    let sample = played.find((g) => variantOf(g) === chosenVariant) ?? played.at(0)
    let results = sample ? resultsOf(finished, player, variantOf(sample)) : []
    return (
      <section id="statsCard" class="card" mix={flow('var(--spacing-m)')}>
        <h2>{texts.statsPage}</h2>
        <div mix={grid({ gutter: 'var(--spacing-s)', minItemSize: 'min(14rem, 100%)' })}>
          <label class="choice">
            {texts.statsPlayer}
            <select
              id="statsPlayer"
              value={playerKey(player)}
              mix={on('change', (e) => {
                chosenPlayer = e.currentTarget.value
                update()
              })}
            >
              {players.map((name) => (
                <option key={playerKey(name)} value={playerKey(name)}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {sample && (
            <label class="choice">
              {texts.statsFor}
              <select
                id="statsVariant"
                value={variantOf(sample)}
                mix={on('change', (e) => {
                  chosenVariant = e.currentTarget.value
                  update()
                })}
              >
                {played.map((g) => (
                  <option key={variantOf(g)} value={variantOf(g)}>
                    {modeName(g, texts)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {sample ? (
          <>
            <dl
              id="statsFigures"
              mix={grid({ gutter: 'var(--spacing-xs)', minItemSize: 'min(9rem, 100%)' })}
            >
              {figures(sample, results, language, texts).map(({ title, value, detail }) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>
                    {value}
                    {detail !== undefined && (
                      <>
                        {' '}
                        <span class="hint">{detail}</span>
                      </>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            <Trend
              title={`${texts.trend}: ${valueTitle(sample, texts)}`}
              values={results.map(({ value }) => value)}
              label={(value) => valueText(sample, value, texts)}
              texts={texts}
            />
            <p class="hint">
              {hasLegs(sample.mode ?? '301') &&
                `${texts.averageNote(averageUnit(sample, texts))}. `}
              {startScoreOf(sample) !== undefined && texts.checkoutsNote}
            </p>
          </>
        ) : (
          <p class="hint">{texts.noStats}</p>
        )}
      </section>
    )
  }
}
