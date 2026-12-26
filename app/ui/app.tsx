import type { Handle } from 'remix/component'
import { shareText } from '../format.ts'
import type { Game } from '../rules.ts'
import { Store } from '../store.ts'
import { AllTime } from './all-time.tsx'
import { grid } from './cube/compositions.ts'
import { GameScreen } from './game-screen.tsx'
import { Header, currentPage } from './header.tsx'
import { SavedGames } from './saved-games.tsx'
import { Setup } from './setup.tsx'
import { ShareBox } from './share-box.tsx'
import type { Shared } from './share-box.tsx'

const SHARE_NOTE_MS = 4000

export function App(
  handle: Handle<{ readonly storage: Storage; readonly languages: readonly string[] }>,
) {
  let store = new Store(handle.props.storage, handle.props.languages)
  function showTitle() {
    document.documentElement.lang = store.language
    let { texts } = store
    let titles = {
      leaderboard: `${texts.leaderboard} – Dartort`,
      new: texts.title,
      saved: `${texts.savedGames} – Dartort`,
    }
    document.title = titles[store.game ? 'new' : currentPage()]
  }
  showTitle()
  function refresh() {
    showTitle()
    handle.update().catch(reportError)
  }
  store.addEventListener('change', refresh, { signal: handle.signal })
  addEventListener('hashchange', refresh, { signal: handle.signal })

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

  return () => {
    let page = currentPage()
    let showsLeaderboard = !store.game && page === 'leaderboard'
    return (
      <div mix={grid({ gutter: 'var(--spacing-l)', minItemSize: '100%' })}>
        {!store.game && <Header store={store} page={page} />}
        <main mix={grid({ gutter: 'var(--spacing-l)', minItemSize: '100%' })}>
          {!store.game && page === 'new' && <Setup store={store} />}
          {!store.game && page === 'saved' && <SavedGames store={store} share={share} />}
          {/* Only hidden elsewhere, so it keeps its chosen filter; without games it has nothing to work out. */}
          <div id="leaderboardPage" hidden={!showsLeaderboard}>
            <AllTime
              games={showsLeaderboard ? store.games : []}
              language={store.language}
              texts={store.texts}
            />
          </div>
          <ShareBox shared={shared} close={closeShareBox} texts={store.texts} />
          {store.saveFailed && (
            <p id="saveError" role="alert">
              {store.texts.saveError}
            </p>
          )}
          {store.game && <GameScreen store={store} game={store.game} share={share} />}
        </main>
      </div>
    )
  }
}
