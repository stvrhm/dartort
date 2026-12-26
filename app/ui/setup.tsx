import { on, ref } from 'remix/component'
import type { Handle } from 'remix/component'
import { BOT_AVERAGES } from '../bot.ts'
import { modeLabel } from '../format.ts'
import { hasLegs, outOf, startScoreOf } from '../rules.ts'
import type { Mode } from '../rules.ts'
import { MAX_PLAYERS } from '../store.ts'
import type { Player, Settings, Store } from '../store.ts'
import type { Texts } from '../texts.ts'
import { flow, grid, repel } from './cube/compositions.ts'
import { dragRow } from './drag-row.ts'
import { Icon } from './icon.tsx'

/** Always in view, three to a row like the others. */
const MAIN_MODES: readonly Mode[] = ['301', 'cricket', 'half']
/** Shown on request; the last row is practice. */
const MORE_MODES: readonly Mode[] = ['501', '701', '1001', 'ladder', 'bobs', 'clock']
const MOST_LEGS = 11
const MOST_SETS = 7

/** The rules of the chosen game, and what its options mean. */
function rulesText({ mode, cutThroat }: Settings, texts: Texts): readonly string[] {
  switch (mode) {
    case 'half': {
      return [texts.rulesHalf]
    }
    case 'cricket': {
      return cutThroat
        ? [texts.rulesCutThroat]
        : [texts.rulesCricket, `Cut-throat: ${texts.cutThroatHint}.`]
    }
    case 'ladder': {
      return [texts.rulesLadder]
    }
    case 'bobs': {
      return [texts.rulesBobs]
    }
    case 'clock': {
      return [texts.rulesClock]
    }
    default: {
      let score = startScoreOf({ mode, names: [], throws: [] })
      return score === undefined
        ? []
        : [texts.rulesCountdown(score), `Double in: ${texts.doubleInHint}.`, texts.outHint]
    }
  }
}

export function Setup(handle: Handle<{ readonly store: Store }>) {
  let { store } = handle.props
  return () => {
    let { settings, texts } = store
    let { mode } = settings
    let countsDown = startScoreOf({ mode, names: [], throws: [] }) !== undefined
    return (
      <form
        id="setup"
        mix={[
          flow('var(--spacing-m)'),
          on('submit', (e) => {
            e.preventDefault()
            store.start()
          }),
        ]}
      >
        <fieldset class="card" aria-label={texts.game} mix={flow('var(--spacing-s)')}>
          <ModeChoice store={store} />
          {countsDown && (
            <>
              <Option store={store} name="doubleIn" label="Double in" />
              <OutChoice store={store} />
            </>
          )}
          {mode === 'cricket' && <Option store={store} name="cutThroat" label="Cut-throat" />}
          {/* Wrapped, because the choice has its own, smaller space inside. */}
          {hasLegs(mode) && (
            <div>
              <LegsChoice store={store} />
            </div>
          )}
        </fieldset>
        {/* The form's space goes above this wrapper; inside, the list has its own. */}
        <div>
          <Players store={store} />
        </div>
        <div class="start">
          <button class="primary">{texts.start}</button>
        </div>
      </form>
    )
  }
}

/** The game to play. Few are played often, so the rest and the rules only show on request. */
function ModeChoice(handle: Handle<{ readonly store: Store }>) {
  let { store } = handle.props
  let showsMore = false
  let showsRules = false
  return () => {
    let { settings, texts } = store
    // The chosen game is never hidden, or nobody could tell what is about to start.
    let more = MORE_MODES.filter((value) => showsMore || value === settings.mode)
    return (
      <div mix={flow('var(--spacing-3xs)')}>
        <div id="mode">
          {[...MAIN_MODES, ...more].map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="mode"
                value={value}
                checked={settings.mode === value}
                mix={on('change', () => store.set({ mode: value }))}
              />
              {modeLabel(value, texts)}
            </label>
          ))}
        </div>
        <div mix={repel('0px')}>
          <button
            type="button"
            id="moreGames"
            class="quiet flush-start"
            aria-expanded={showsMore}
            mix={on('click', () => {
              showsMore = !showsMore
              handle.update().catch(reportError)
            })}
          >
            {showsMore ? texts.fewerGames : texts.moreGames}
          </button>
          <button
            type="button"
            id="showRules"
            class="quiet flush-end"
            aria-expanded={showsRules}
            mix={on('click', () => {
              showsRules = !showsRules
              handle.update().catch(reportError)
            })}
          >
            <Icon name="info" />
            {texts.rules}
          </button>
        </div>
        {showsRules && (
          <div id="rules" class="hint" mix={flow('var(--spacing-2xs)')}>
            {rulesText(settings, texts).map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        )}
      </div>
    )
  }
}

function OutChoice(handle: Handle<{ readonly store: Store }>) {
  let { store } = handle.props
  return () => {
    let { settings, texts } = store
    let out = outOf({ ...settings, names: [], throws: [] })
    return (
      <label class="choice">
        {texts.finishWith}
        <select
          id="out"
          value={out}
          mix={on('change', (e) => {
            let { value } = e.currentTarget
            store.set({ doubleOut: value === 'double', masterOut: value === 'master' })
          })}
        >
          <option value="any">{texts.finishAny}</option>
          <option value="double">{texts.finishDouble}</option>
          <option value="master">{texts.finishMaster}</option>
        </select>
      </label>
    )
  }
}

function LegsChoice(handle: Handle<{ readonly store: Store }>) {
  let { store } = handle.props
  function choice(name: 'legs' | 'sets', label: string, most: number) {
    return (
      <label class="choice">
        {label}
        <select
          id={name}
          value={String(store.settings[name])}
          mix={on('change', (e) => store.set({ [name]: Number(e.currentTarget.value) }))}
        >
          {Array.from({ length: most }, (_, i) => String(i + 1)).map((count) => (
            <option key={count} value={count}>
              {count}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return () => {
    let { settings, texts } = store
    return (
      <div mix={flow('var(--spacing-3xs)')}>
        <div mix={grid({ gutter: 'var(--spacing-s)', minItemSize: '8rem' })}>
          {choice('legs', texts.legsToWin, MOST_LEGS)}
          {choice('sets', texts.setsToWin, MOST_SETS)}
        </div>
        {settings.legs * settings.sets > 1 && <p class="hint">{texts.legsHint}</p>}
      </div>
    )
  }
}

function Option(
  handle: Handle<{
    readonly store: Store
    readonly name: 'doubleIn' | 'cutThroat'
    readonly label: string
  }>,
) {
  return () => {
    let { store, name, label } = handle.props
    return (
      <label class="check">
        <input
          type="checkbox"
          id={name}
          checked={store.settings[name]}
          mix={on('change', (e) => store.set({ [name]: e.currentTarget.checked }))}
        />
        {label}
      </label>
    )
  }
}

/** A person's name, or how well the computer plays. */
function PlayerField(
  handle: Handle<{ readonly store: Store; readonly player: Player; readonly number: number }>,
) {
  return () => {
    let { store, player, number } = handle.props
    let { texts } = store
    if (player.bot !== null) {
      return (
        <select
          aria-label={texts.botLevel(texts.player(number))}
          value={String(player.bot)}
          mix={on('change', (e) => store.setBot(player, Number(e.currentTarget.value)))}
        >
          {/* The row is narrow, so what the number means is only said in the open list. */}
          <optgroup label={texts.botAverages}>
            {BOT_AVERAGES.map((average) => (
              <option key={average} value={String(average)}>
                {texts.botName(average)}
              </option>
            ))}
          </optgroup>
        </select>
      )
    }
    return (
      <input
        defaultValue={player.name}
        maxLength={20}
        placeholder={texts.player(number)}
        autoComplete="off"
        aria-label={texts.playerField(number)}
        mix={on('input', (e) => store.rename(player, e.currentTarget.value))}
      />
    )
  }
}

function Players(handle: Handle<{ readonly store: Store }>) {
  let { store } = handle.props
  let list: HTMLElement

  async function add() {
    store.addPlayer()
    await handle.update()
    list.querySelector<HTMLInputElement>('.player:last-child input')?.focus()
  }
  async function move(from: number, to: number) {
    if (to < 0 || to >= store.players.length) {
      return
    }
    store.movePlayer(from, to)
    await handle.update()
    // Keep focus on the moved player so the same key can be pressed again.
    list.children[to].querySelector<HTMLButtonElement>('.move')?.focus()
  }

  return () => {
    let { players, texts } = store
    let full = players.length >= MAX_PLAYERS
    return (
      <section class="card" mix={flow('var(--spacing-xs)')}>
        <div mix={repel('var(--spacing-s)')}>
          <div>
            <h2>{texts.players}</h2>
            <p class="hint">{texts.playersHint}</p>
          </div>
          <button
            type="button"
            id="shuffle"
            class="quiet flush-end"
            disabled={players.length < 2}
            mix={on('click', () => store.shuffle())}
          >
            {texts.shuffle}
          </button>
        </div>
        <div
          id="players"
          mix={ref((el) => {
            list = el
          })}
        >
          {players.map((player, i) => {
            let name = player.bot === null ? player.name.trim() : texts.botName(player.bot)
            let who = name === '' ? texts.playerWithoutName(i + 1) : name
            return (
              <div key={player.id} class="player">
                <span class="number" aria-hidden="true">
                  {i + 1}
                </span>
                <PlayerField store={store} player={player} number={i + 1} />
                {/* Dragged, or moved with the arrow keys. For those who can do neither, a tap moves one down. */}
                <button
                  type="button"
                  class="quiet move"
                  aria-label={texts.movePlayer(who, i + 1, players.length)}
                  disabled={players.length < 2}
                  mix={[
                    on('pointerdown', (e) =>
                      dragRow(
                        e,
                        e.currentTarget.parentElement!,
                        (to) => move(i, to),
                        handle.signal,
                      ),
                    ),
                    on('keydown', (e) => {
                      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                        e.preventDefault()
                        return move(i, e.key === 'ArrowUp' ? i - 1 : i + 1)
                      }
                    }),
                    on('click', () => move(i, (i + 1) % players.length)),
                  ]}
                >
                  <Icon name="grip" />
                </button>
                <button
                  type="button"
                  class="quiet remove"
                  aria-label={texts.removePlayer(i + 1)}
                  disabled={!store.canRemove(player)}
                  mix={on('click', () => store.removePlayer(player))}
                >
                  <Icon name="remove" />
                </button>
              </div>
            )
          })}
        </div>
        <button type="button" id="add" disabled={full} mix={on('click', add)}>
          {full ? texts.playersFull(MAX_PLAYERS) : texts.add}
        </button>
        <button
          type="button"
          id="addBot"
          class="quiet"
          disabled={full}
          mix={on('click', () => store.addBot())}
        >
          {texts.addBot}
        </button>
      </section>
    )
  }
}
