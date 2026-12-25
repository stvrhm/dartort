import { on, ref } from 'remix/component'
import type { Handle } from 'remix/component'
import type { Mode } from '../rules.ts'
import { MAX_PLAYERS } from '../store.ts'
import type { Settings, Store } from '../store.ts'
import { flow, repel } from './cube/compositions.ts'
import { Icon } from './icon.tsx'

const MODES: readonly { readonly value: Mode; readonly label: string }[] = [
  { label: '301', value: '301' },
  { label: '501', value: '501' },
  { label: 'Half-it', value: 'half' },
  { label: 'Cricket', value: 'cricket' },
]

const RULES = {
  cricket:
    'Only 15 to 20 and bull count. Hit a number three times to close it; doubles count as two hits, trebles as three. Extra hits score points until every other player has closed that number too. Close everything with at least as many points as everyone else to win.',
  cutThroat:
    "Only 15 to 20 and bull count. Hit a number three times to close it; doubles count as two hits, trebles as three. Extra hits give points to every opponent who hasn't closed that number. Close everything with no more points than anyone else to win.",
  half: 'Everyone starts with 40. Each round has a target: 15, 16, any double, 17, 18, any treble, 19, 20, bull. Hits add their points. Miss with all three darts and your score is halved. Highest score wins.',
}

export function Setup(handle: Handle<{ readonly store: Store }>) {
  let { store } = handle.props
  return () => {
    let { mode, cutThroat } = store.settings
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
        <fieldset class="card" aria-label="Game" mix={flow('var(--spacing-s)')}>
          <div id="mode">
            {MODES.map(({ value, label }) => (
              <label key={value}>
                <input
                  type="radio"
                  name="mode"
                  value={value}
                  checked={mode === value}
                  mix={on('change', () => store.set({ mode: value }))}
                />
                {label}
              </label>
            ))}
          </div>
          {(mode === '301' || mode === '501') && (
            <>
              <Option
                store={store}
                name="doubleIn"
                label="Double in"
                hint="Scoring starts with a double or bullseye"
              />
              <Option
                store={store}
                name="doubleOut"
                label="Double out"
                hint="Finish on a double or bullseye"
              />
            </>
          )}
          {mode === 'cricket' && (
            <Option
              store={store}
              name="cutThroat"
              label="Cut-throat"
              hint="Extra hits give points to opponents, lowest score wins"
            />
          )}
          {mode === 'half' && (
            <p id="rules" class="hint">
              {RULES.half}
            </p>
          )}
          {mode === 'cricket' && (
            <p id="rules" class="hint">
              {cutThroat ? RULES.cutThroat : RULES.cricket}
            </p>
          )}
        </fieldset>
        {/* The form's space goes above this wrapper; inside, the list has its own. */}
        <div>
          <Players store={store} />
        </div>
        <div class="start">
          <button class="primary">Start game</button>
        </div>
      </form>
    )
  }
}

function Option(
  handle: Handle<{
    readonly store: Store
    readonly name: Exclude<keyof Settings, 'mode'>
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
    let { players } = store
    let full = players.length >= MAX_PLAYERS
    return (
      <section class="card" mix={flow('var(--spacing-xs)')}>
        <div mix={repel('var(--spacing-s)')}>
          <div>
            <h2>Players</h2>
            <p class="hint">In throwing order</p>
          </div>
          <button
            type="button"
            id="shuffle"
            class="quiet"
            disabled={players.length < 2}
            mix={on('click', () => store.shuffle())}
          >
            Shuffle
          </button>
        </div>
        <div
          id="players"
          mix={ref((el) => {
            list = el
          })}
        >
          {players.map((player, i) => {
            let name = player.name.trim()
            let who = name === '' ? `player ${i + 1}` : name
            return (
              <div key={player.id} class="player">
                <span class="number" aria-hidden="true">
                  {i + 1}
                </span>
                <input
                  defaultValue={player.name}
                  maxLength={20}
                  placeholder={`Player ${i + 1}`}
                  autoComplete="off"
                  aria-label={`Player ${i + 1} name`}
                  mix={on('input', (e) => store.rename(player, e.currentTarget.value))}
                />
                <button
                  type="button"
                  class="quiet move"
                  aria-label={`Move ${who} earlier`}
                  disabled={i === 0}
                  mix={on('click', () => move(i, -1))}
                >
                  <Icon name="up" />
                </button>
                <button
                  type="button"
                  class="quiet move"
                  aria-label={`Move ${who} later`}
                  disabled={i === players.length - 1}
                  mix={on('click', () => move(i, 1))}
                >
                  <Icon name="down" />
                </button>
                <button
                  type="button"
                  class="quiet remove"
                  aria-label={`Remove player ${i + 1}`}
                  disabled={players.length === 1}
                  mix={on('click', () => store.removePlayer(player))}
                >
                  <Icon name="remove" />
                </button>
              </div>
            )
          })}
        </div>
        <button type="button" id="add" disabled={full} mix={on('click', add)}>
          {full ? 'Maximum 10 players' : 'Add player'}
        </button>
      </section>
    )
  }
}
