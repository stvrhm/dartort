// Opens the real app in the test browser, with its own storage, and offers shortcuts for using it.
import { render } from 'remix/component/test'
import type { Game, Mode } from '../app/rules.ts'
import { App } from '../app/ui/app.tsx'

export interface Env {
  /** What the browser has stored; tests may change these fields at any time. */
  storage: Record<string, string>
  storageFull?: boolean
  /** The browser's languages, most preferred first. */
  languages?: string[]
  confirm: () => boolean
  navigator: {
    share?: (data: { text: string }) => Promise<void>
    clipboard?: { writeText: (text: string) => Promise<void> }
  }
  AudioContext?: unknown
  /** Pretends to be a phone. */
  phone?: boolean
  /** The page to open, such as `#leaderboard`; the new game page if missing. */
  hash?: string
  /** The address's path, such as `/de/`; the test runner's own if missing. */
  path?: string
}
export type Page = ReturnType<typeof openPage>

/** Has no language in it, so the app behaves as on `/`. */
const RUNNER_PATH = location.pathname + location.search

const realMatchMedia = window.matchMedia.bind(window)

let closeLast: (() => void) | undefined

export function openPage(options: Partial<Env> = {}) {
  closeLast?.()
  history.replaceState(null, '', (options.path ?? RUNNER_PATH) + (options.hash ?? '#'))
  let env: Env = Object.assign(options, {
    confirm: options.confirm ?? (() => true),
    navigator: options.navigator ?? {},
    storage: options.storage ?? {},
  })
  window.confirm = () => env.confirm()
  window.matchMedia = (query) =>
    Object.defineProperty(realMatchMedia(query), 'matches', { value: env.phone === true })
  Object.assign(window, { AudioContext: env.AudioContext })
  for (let name of ['share', 'clipboard'] as const) {
    Object.defineProperty(navigator, name, { configurable: true, get: () => env.navigator[name] })
  }
  let storage = {
    getItem: (key: string) => env.storage[key] ?? null,
    setItem(key: string, value: string) {
      if (env.storageFull === true) {
        throw new Error('QuotaExceededError')
      }
      env.storage[key] = value
    },
  } as Storage

  let {
    container,
    act: flush,
    cleanup,
  } = render(<App storage={storage} languages={env.languages ?? ['en']} />)
  // Each action gets its own turn of the event loop, as real ones do; Remix takes many updates in one turn for an endless loop.
  async function act(action: () => unknown) {
    await flush(action)
    await new Promise((resolve) => {
      setTimeout(resolve)
    })
  }
  closeLast = cleanup

  function find<E extends Element = HTMLElement>(id: string) {
    return container.querySelector<E>(`#${id}`)
  }
  function get<E extends Element = HTMLElement>(id: string) {
    let element = find<E>(id)
    if (!element) {
      throw new Error(`#${id} is not on the page`)
    }
    return element
  }
  function press(element: Element) {
    return act(() => {
      element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
  }
  function segments() {
    return [...container.querySelectorAll('.seg')]
  }
  function texts(element: Element) {
    return [...element.children].map((child) => child.textContent)
  }
  function savedItem(index: number) {
    return get('savedList').children[index]
  }

  let page = {
    act,
    checked: (id: string) => get<HTMLInputElement>(id).checked,
    async chooseMode(mode: Mode) {
      if (!get('mode').querySelector(`[value="${mode}"]`)) {
        await page.click('moreGames')
      }
      await press(get('mode').querySelector(`[value="${mode}"]`)!)
    },
    click: (id: string) => press(get(id)),
    disabled: (id: string) => get<HTMLButtonElement>(id).disabled,
    env,
    get,
    /** Follows a link in the header. */
    async goTo(link: 'linkNew' | 'linkSaved' | 'linkLeaderboard') {
      let changed = new Promise((resolve) => {
        addEventListener('hashchange', resolve, { once: true })
      })
      await press(get(link))
      await changed
      await act(() => undefined) // Lets the new page render
    },
    async hit(...labels: string[]) {
      for (let label of labels) {
        await press(container.querySelector(`.seg[aria-label="${label}"]`)!)
      }
    },
    lit: () => segments().filter((segment) => !segment.classList.contains('off')).length,
    async miss(times = 1) {
      for (let i = 0; i < times; i++) {
        await page.click('miss')
      }
    },
    /** The names in the setup form, joined. */
    names: () =>
      page
        .players()
        .map((p) => p.input.value)
        .join(''),
    players: () =>
      [...get('players').children].map((row) => ({
        handle: row.querySelector<HTMLButtonElement>('.move')!,
        input: row.querySelector('input')!,
        remove: row.querySelector<HTMLButtonElement>('.remove')!,
        row,
      })),
    press,
    reload: () =>
      openPage(Object.assign(env, { hash: location.hash === '' ? '#' : location.hash })),
    rename: (i: number, name: string) =>
      act(() => {
        let { input } = page.players()[i]
        input.value = name
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }),
    saved: (): { games: Game[] } => JSON.parse(env.storage.darts301),
    /** The button of a saved game: Open is either Resume or View. */
    savedButton: (index: number, name: 'Open' | 'Share' | 'Delete') =>
      savedItem(index).querySelectorAll('button')[['Open', 'Share', 'Delete'].indexOf(name)],
    savedStatus: (index: number) => savedItem(index).children[1].textContent,
    savedTitles: () => [...get('savedList').children].map((item) => item.children[0].textContent),
    segments,
    select: (id: string, value: string) =>
      act(() => {
        let element = get<HTMLSelectElement>(id)
        element.value = value
        element.dispatchEvent(new Event('change', { bubbles: true }))
      }),
    /** Whether the element is on the page and not hidden. */
    shows: (id: string) => {
      let element = find(id)
      return !!element && !element.closest('[hidden]')
    },
    async start(mode: Mode = '301') {
      await page.chooseMode(mode)
      await press(get('setup').querySelector('.primary')!)
    },
    /** Presses buttons of the number pad, by the text on them. */
    async tap(...labels: string[]) {
      for (let label of labels) {
        let buttons = [...get('pad').querySelectorAll('button')]
        await press(buttons.find((button) => button.textContent === label)!)
      }
    },
    text: (id: string) => get(id).textContent,
    texts,
  }
  return page
}

/** Opens the page with these games already saved; the first one is on screen unless `current` says otherwise. */
export function openGames(games: Game[], current = 0, env: Partial<Env> = {}) {
  return openPage({
    ...env,
    storage: { darts301: JSON.stringify({ current, games, names: ['A', 'B'] }) },
  })
}
