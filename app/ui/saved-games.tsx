import { on, type Handle } from 'remix/component'
import { dateText, joinText, modeName, resultText } from '../format.ts'
import { stateOf } from '../rules.ts'
import type { Game } from '../rules.ts'
import type { Store } from '../store.ts'
import { cluster, flow, grid } from './cube/compositions.ts'

export function SavedGames(
  handle: Handle<{ readonly store: Store; readonly share: (game: Game) => Promise<void> }>,
) {
  let { store, share } = handle.props

  function remove(game: Game) {
    if (confirm('Delete this saved game? It will no longer count in the all-time leaderboard.')) {
      store.remove(game)
    }
  }

  return () => (
    <section id="saved" mix={flow('var(--spacing-xs)')}>
      <h2>Saved games</h2>
      <ul
        id="savedList"
        role="list"
        mix={grid({ gutter: 'var(--spacing-s)', minItemSize: 'min(18rem, 100%)' })}
      >
        {store.games.toReversed().map((game) => {
          let s = stateOf(game)
          let mode = modeName(game)
          let date = dateText(game)
          let names = game.names.join(', ')
          let about = joinText([`${mode} game`, names, date], ', ')
          let open = s.winners ? 'View' : 'Resume'
          return (
            <li key={game} mix={flow('var(--spacing-3xs)')}>
              <p class="title">{`${mode}: ${names}`}</p>
              <p class="hint">{joinText([resultText(game, s), date], ' · ')}</p>
              <div mix={cluster('var(--spacing-xs)')}>
                <button
                  type="button"
                  aria-label={`${open} ${about}`}
                  mix={on('click', () => store.open(game))}
                >
                  {open}
                </button>
                <button
                  type="button"
                  aria-label={`Share ${about}`}
                  mix={on('click', () => share(game))}
                >
                  Share
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${about}`}
                  mix={on('click', () => remove(game))}
                >
                  Delete
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
