import { on, type Handle } from 'remix/component'
import { dateText, joinText, matchName, modeName, resultText } from '../format.ts'
import { stateOf } from '../rules.ts'
import type { Game } from '../rules.ts'
import type { Store } from '../store.ts'
import { cluster, flow, grid } from './cube/compositions.ts'

export function SavedGames(
  handle: Handle<{ readonly store: Store; readonly share: (game: Game) => Promise<void> }>,
) {
  let { store, share } = handle.props

  function remove(game: Game) {
    if (confirm(store.texts.deleteConfirm)) {
      store.remove(game)
    }
  }

  return () => {
    let { language, texts } = store
    return (
      <section id="saved" class="card" mix={flow('var(--spacing-xs)')}>
        <h2>{texts.savedGames}</h2>
        {store.games.length === 0 ? (
          <p id="savedNote" class="hint">
            {texts.noSavedGames}
          </p>
        ) : (
          <ul
            id="savedList"
            role="list"
            mix={grid({ gutter: 'var(--spacing-s)', minItemSize: 'min(18rem, 100%)' })}
          >
            {store.games.toReversed().map((game) => {
              let s = stateOf(game)
              let mode = joinText([modeName(game, texts), matchName(game, texts)], ', ')
              let date = dateText(game, language)
              let names = game.names.join(', ')
              let details = joinText([names, date], ', ')
              let open = s.winners ? texts.view : texts.resume
              return (
                <li key={game} mix={flow('var(--spacing-3xs)')}>
                  <p>
                    <strong>{mode}:</strong> {names}
                  </p>
                  <p class="hint">{joinText([resultText(game, s, texts), date], ' · ')}</p>
                  <div mix={cluster('var(--spacing-3xs)')}>
                    <button
                      type="button"
                      aria-label={texts.gameAction(open, mode, details)}
                      mix={on('click', () => store.open(game))}
                    >
                      {open}
                    </button>
                    <button
                      type="button"
                      class="quiet"
                      aria-label={texts.gameAction(texts.share, mode, details)}
                      mix={on('click', () => share(game))}
                    >
                      {texts.share}
                    </button>
                    <button
                      type="button"
                      class="quiet"
                      aria-label={texts.gameAction(texts.delete, mode, details)}
                      mix={on('click', () => remove(game))}
                    >
                      {texts.delete}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    )
  }
}
