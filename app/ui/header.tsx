import { on } from 'remix/component'
import type { Handle } from 'remix/component'
import type { Store } from '../store.ts'
import { cluster, repel } from './cube/compositions.ts'
import { Icon } from './icon.tsx'
import { LanguageSwitch } from './language-switch.tsx'

export type PageName = 'new' | 'saved' | 'leaderboard' | 'stats'

/** Each page's address. Only the part after `#` changes, so names typed into the setup aren't lost. */
const HREFS: Readonly<Record<PageName, string>> = {
  leaderboard: '#leaderboard',
  new: '#',
  saved: '#saved-games',
  stats: '#stats',
}

/** The page the address asks for; the new game page unless it is another one's. */
export function currentPage(): PageName {
  let pages: readonly PageName[] = ['saved', 'leaderboard', 'stats']
  return pages.find((page) => location.hash === HREFS[page]) ?? 'new'
}

export function goTo(page: PageName) {
  location.hash = HREFS[page]
}

export function Header(handle: Handle<{ readonly store: Store; readonly page: PageName }>) {
  let { store } = handle.props
  return () => {
    let { page } = handle.props
    let { texts } = store
    return (
      <header id="header" mix={repel('var(--spacing-s)')}>
        <h1>
          <a href={HREFS.new} mix={cluster('var(--spacing-xs)')}>
            <img class="logo" src="/logos/fadenkreuz/icon.svg" width="44" height="44" alt="" />
            <img src="/logos/fadenkreuz/wordmark.svg" width="137" height="35" alt="Dartort" />
          </a>
        </h1>
        <button
          id="menuButton"
          class="quiet"
          type="button"
          popovertarget="menu"
          aria-label={texts.menu}
        >
          <Icon name="menu" />
        </button>
        {/* A popover on small screens; the styles show it in the header's row on wide ones. */}
        <div id="menu" popover="auto">
          <nav mix={on('click', (event) => event.currentTarget.parentElement?.hidePopover())}>
            <a id="linkNew" href={HREFS.new} aria-current={page === 'new' ? 'page' : undefined}>
              {texts.newGame}
            </a>
            <a
              id="linkSaved"
              href={HREFS.saved}
              aria-current={page === 'saved' ? 'page' : undefined}
            >
              {texts.savedGames}
            </a>
            <a
              id="linkLeaderboard"
              href={HREFS.leaderboard}
              aria-current={page === 'leaderboard' ? 'page' : undefined}
            >
              {texts.leaderboard}
            </a>
            <a
              id="linkStats"
              href={HREFS.stats}
              aria-current={page === 'stats' ? 'page' : undefined}
            >
              {texts.statsPage}
            </a>
          </nav>
          <LanguageSwitch store={store} />
        </div>
      </header>
    )
  }
}
