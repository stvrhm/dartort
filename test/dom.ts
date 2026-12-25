// A simulated browser page for tests, so they run in plain Node. Import it before anything from Remix.
// It has no layout: check visual changes in a real browser.
import { JSDOM } from 'jsdom'

const { window } = new JSDOM('<!doctype html><body></body>', {
  pretendToBeVisual: true,
  url: 'http://localhost/',
})
for (let name of Object.getOwnPropertyNames(window)) {
  if (!(name in globalThis)) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: Reflect.get(window, name),
      writable: true,
    })
  }
}
// Node has its own versions of these; elements only accept the page's.
for (let name of ['AbortController', 'AbortSignal', 'Event', 'EventTarget', 'navigator'] as const) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value: Reflect.get(window, name),
    writable: true,
  })
}
// Remix puts the styles of `css()` here; jsdom has no such list.
document.adoptedStyleSheets = []
// Browsers log these; in a test an unexpected error should fail.
Object.assign(globalThis, {
  reportError(error: unknown) {
    throw error
  },
})
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: globalThis,
  writable: true,
})
