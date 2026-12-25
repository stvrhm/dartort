import { on, ref } from 'remix/component'
import type { Handle } from 'remix/component'
import type { Mode } from '../rules.ts'
import { MAX_PLAYERS } from '../store.ts'
import type { Settings, Store } from '../store.ts'
import type { Language } from '../texts.ts'
import { cluster, flow } from './cube/compositions.ts'

const MODES: readonly { readonly value: Mode; readonly label: string }[] = [
  { label: '301', value: '301' },
  { label: '501', value: '501' },
  { label: 'Half-it', value: 'half' },
  { label: 'Cricket', value: 'cricket' },
]

export function Setup(handle: Handle<{ readonly store: Store }>) {
  let { store } = handle.props
  return () => {
    let { settings, texts } = store
    let { mode, cutThroat } = settings
    return (
      <form
        id="setup"
        mix={[
          flow('var(--spacing-l)'),
          on('submit', (e) => {
            e.preventDefault()
            store.start()
          }),
        ]}
      >
        <LanguageSwitch store={store} />
        <h1 mix={cluster('var(--spacing-s)')}>
          <img class="logo" src="/logos/fadenkreuz/icon.svg" width="56" height="56" alt="" />
          <img
            class="wordmark"
            src="/logos/fadenkreuz/wordmark.svg"
            width="176"
            height="45"
            alt="Dartort"
          />
        </h1>
        <label class="field">
          {texts.game}
          <select
            id="mode"
            value={mode}
            mix={on('change', (event) => {
              let { value } = event.currentTarget
              store.set({ mode: MODES.find((option) => option.value === value)?.value ?? '301' })
            })}
          >
            {MODES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div id="options" mix={flow('var(--spacing-xs)')}>
          {(mode === '301' || mode === '501') && (
            <>
              <Option store={store} name="doubleIn" label={texts.doubleInOption} />
              <Option store={store} name="doubleOut" label={texts.doubleOutOption} />
            </>
          )}
          {mode === 'cricket' && (
            <Option store={store} name="cutThroat" label={texts.cutThroatOption} />
          )}
          {mode === 'half' && (
            <p id="rules" class="hint">
              {texts.rulesHalf}
            </p>
          )}
          {mode === 'cricket' && (
            <p id="rules" class="hint">
              {cutThroat ? texts.rulesCutThroat : texts.rulesCricket}
            </p>
          )}
        </div>
        {/* The form's space goes above this wrapper; inside, the list has its own. */}
        <div>
          <Players store={store} />
        </div>
        <button class="primary">{texts.start}</button>
      </form>
    )
  }
}

/** Each language is named in itself, so it can be found from the wrong one. */
const LANGUAGES: readonly { readonly value: Language; readonly label: string }[] = [
  { label: 'Deutsch', value: 'de' },
  { label: 'English', value: 'en' },
]

function LanguageSwitch(handle: Handle<{ readonly store: Store }>) {
  let { store } = handle.props
  return () => (
    <div
      id="language"
      role="group"
      aria-label={store.texts.language}
      mix={cluster('var(--spacing-xs)')}
    >
      {LANGUAGES.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          lang={value}
          aria-pressed={store.language === value ? 'true' : 'false'}
          mix={on('click', () => store.setLanguage(value))}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function Option(
  handle: Handle<{
    readonly store: Store
    readonly name: Exclude<keyof Settings, 'mode'>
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
        />{' '}
        {label}
      </label>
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
      <section mix={flow('var(--spacing-xs)')}>
        <h2>{texts.players}</h2>
        <p class="hint">{texts.playersHint}</p>
        <div
          id="players"
          mix={[
            flow('var(--spacing-xs)'),
            ref((el) => {
              list = el
            }),
          ]}
        >
          {players.map((player, i) => {
            let name = player.name.trim()
            let who = name === '' ? texts.playerWithoutName(i + 1) : name
            return (
              <div key={player.id} class="player">
                <input
                  defaultValue={player.name}
                  maxLength={20}
                  placeholder={texts.player(i + 1)}
                  autoComplete="off"
                  aria-label={texts.playerField(i + 1)}
                  mix={on('input', (e) => store.rename(player, e.currentTarget.value))}
                />
                <button
                  type="button"
                  class="move"
                  aria-label={texts.moveEarlier(who)}
                  disabled={i === 0}
                  mix={on('click', () => move(i, -1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  class="move"
                  aria-label={texts.moveLater(who)}
                  disabled={i === players.length - 1}
                  mix={on('click', () => move(i, 1))}
                >
                  ↓
                </button>
                <button
                  type="button"
                  aria-label={texts.removePlayer(i + 1)}
                  disabled={players.length === 1}
                  mix={on('click', () => store.removePlayer(player))}
                >
                  {texts.remove}
                </button>
              </div>
            )
          })}
        </div>
        <div mix={cluster('var(--spacing-xs)')}>
          <button type="button" id="add" disabled={full} mix={on('click', add)}>
            {full ? texts.playersFull(MAX_PLAYERS) : texts.add}
          </button>
          <button
            type="button"
            id="shuffle"
            disabled={players.length < 2}
            mix={on('click', () => store.shuffle())}
          >
            {texts.shuffle}
          </button>
        </div>
      </section>
    )
  }
}
