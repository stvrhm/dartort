import type { Handle } from 'remix/component'
import { shareText } from '../format.ts'
import type { Game } from '../rules.ts'
import { Store } from '../store.ts'
import { AllTime } from './all-time.tsx'
import { cluster, grid, switcher } from './cube/compositions.ts'
import { GameScreen } from './game-screen.tsx'
import { LanguageSwitch } from './language-switch.tsx'
import { SavedGames } from './saved-games.tsx'
import { Setup } from './setup.tsx'
import { ShareBox } from './share-box.tsx'
import type { Shared } from './share-box.tsx'

const SHARE_NOTE_MS = 4000

export function App(
  handle: Handle<{ readonly storage: Storage; readonly languages: readonly string[] }>,
) {
  let store = new Store(handle.props.storage, handle.props.languages)
  function showLanguage() {
    document.documentElement.lang = store.language
    document.title = store.texts.title
  }
  showLanguage()
  function refresh() {
    showLanguage()
    handle.update().catch(reportError)
  }
  store.addEventListener('change', refresh, { signal: handle.signal })

  let shared: Shared | null = null
  let shareTimer: ReturnType<typeof setTimeout> | undefined
  handle.signal.addEventListener('abort', () => clearTimeout(shareTimer))

  function closeShareBox() {
    shared = null
    refresh()
  }
  function showShareBox(text: string) {
    clearTimeout(shareTimer)
    shared = { text }
    refresh()
    if (text === '') {
      shareTimer = setTimeout(closeShareBox, SHARE_NOTE_MS)
    }
  }
  // Use the device's share menu if there is one, otherwise copy, otherwise show the text to copy by hand.
  async function share(game: Game) {
    let text = shareText(game, store.language)
    if ('share' in navigator && typeof navigator.share === 'function') {
      try {
        await navigator.share({ text })
        return
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          return // Closed the share menu
        }
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      showShareBox('')
    } catch {
      showShareBox(text)
    }
  }

  return () => (
    <div mix={grid({ gutter: 'var(--spacing-l)', minItemSize: '100%' })}>
      {!store.game && <LanguageSwitch store={store} />}
      {!store.game && (
        <h1 id="brand" mix={cluster('var(--spacing-xs)')}>
          <img class="logo" src="/logos/fadenkreuz/icon.svg" width="44" height="44" alt="" />
          <img src="/logos/fadenkreuz/wordmark.svg" width="137" height="35" alt="Dartort" />
        </h1>
      )}
      {/* Only hidden during a game, so the leaderboard keeps its chosen filter; without games it has nothing to work out. */}
      <div
        id="home"
        hidden={store.game !== null}
        mix={switcher({ gutter: 'var(--spacing-l)', targetContainerWidth: '48rem' })}
      >
        {!store.game && <Setup store={store} />}
        <div
          id="history"
          hidden={store.games.length === 0}
          mix={grid({ gutter: 'var(--spacing-m)', minItemSize: '100%' })}
        >
          <AllTime
            games={store.game ? [] : store.games}
            language={store.language}
            texts={store.texts}
          />
          {!store.game && store.games.length > 0 && <SavedGames store={store} share={share} />}
        </div>
      </div>
      <ShareBox shared={shared} close={closeShareBox} texts={store.texts} />
      {store.saveFailed && (
        <p id="saveError" role="alert">
          {store.texts.saveError}
        </p>
      )}
      {store.game && <GameScreen store={store} game={store.game} share={share} />}
    </div>
  )
}
