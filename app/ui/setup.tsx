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
import { Icon } from './icon.tsx'

/** Three to a row; the last row is practice. */
const MODES: readonly Mode[] = [
  '301',
  '501',
  '701',
  '1001',
  'cricket',
  'half',
  'ladder',
  'bobs',
  'clock',
]
const MOST_LEGS = 11
const MOST_SETS = 7

function rulesText({ mode, cutThroat }: Settings, texts: Texts) {
  switch (mode) {
    case 'half': {
      return texts.rulesHalf
    }
    case 'cricket': {
      return cutThroat ? texts.rulesCutThroat : texts.rulesCricket
    }
    case 'ladder': {
      return texts.rulesLadder
    }
    case 'bobs': {
      return texts.rulesBobs
    }
    case 'clock': {
      return texts.rulesClock
    }
    default: {
      return ''
    }
  }
}

export function Setup(handle: Handle<{ readonly store: Store }>) {
  let { store } = handle.props
  return () => {
    let { settings, texts } = store
    let { mode } = settings
    let countsDown = startScoreOf({ mode, names: [], throws: [] }) !== undefined
    let rules = rulesText(settings, texts)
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
          <div id="mode">
            {MODES.map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="mode"
                  value={value}
                  checked={mode === value}
                  mix={on('change', () => store.set({ mode: value }))}
                />
                {modeLabel(value, texts)}
              </label>
            ))}
          </div>
          {countsDown && (
            <>
              <Option store={store} name="doubleIn" label="Double in" hint={texts.doubleInHint} />
              <OutChoice store={store} />
            </>
          )}
          {mode === 'cricket' && (
            <Option store={store} name="cutThroat" label="Cut-throat" hint={texts.cutThroatHint} />
          )}
          {/* Wrapped, because the choice has its own, smaller space inside. */}
          {hasLegs(mode) && (
            <div>
              <LegsChoice store={store} />
            </div>
          )}
          {rules !== '' && (
            <p id="rules" class="hint">
              {rules}
            </p>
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
    readonly hint: string
  }>,
) {
  return () => {
    let { store, name, label, hint } = handle.props
    return (
      <label class="check">
        <input
          type="checkbox"
          id={name}
          checked={store.settings[name]}
          mix={on('change', (e) => store.set({ [name]: e.currentTarget.checked }))}
        />
        <span>
          {label} <span class="hint">{hint}</span>
        </span>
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
          {BOT_AVERAGES.map((average) => (
            <option key={average} value={String(average)}>
              {texts.botOption(average)}
            </option>
          ))}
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
  async function move(from: number, step: -1 | 1) {
    store.movePlayer(from, step)
    await handle.update()
    // Keep focus on the moved player so the same arrow can be pressed again.
    let [up, down] = list.children[from + step].querySelectorAll<HTMLButtonElement>('.move')
    let [same, other] = step < 0 ? [up, down] : [down, up]
    ;(same.disabled ? other : same).focus()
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
            class="quiet"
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
                <button
                  type="button"
                  class="quiet move"
                  aria-label={texts.moveEarlier(who)}
                  disabled={i === 0}
                  mix={on('click', () => move(i, -1))}
                >
                  <Icon name="up" />
                </button>
                <button
                  type="button"
                  class="quiet move"
                  aria-label={texts.moveLater(who)}
                  disabled={i === players.length - 1}
                  mix={on('click', () => move(i, 1))}
                >
                  <Icon name="down" />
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
