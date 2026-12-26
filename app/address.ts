// Which language the page's address asks for. `/` leaves the choice to the browser and the player.
import { isLanguage } from './texts.ts'
import type { Language } from './texts.ts'

/** Each language's own page, so that search engines can list it. */
export const LANGUAGE_PATHS: Readonly<Record<Language, string>> = { de: '/de/', en: '/en/' }

/** The language of `/de/` or `/en/`; null on `/`. */
export function addressLanguage(): Language | null {
  let [, first] = location.pathname.split('/')
  return isLanguage(first) ? first : null
}

/** Moves from one language's address to the other's without loading it, so names typed into the setup stay. */
export function showLanguageInAddress(language: Language) {
  if (addressLanguage() === null) {
    return
  }
  let path = LANGUAGE_PATHS[language]
  history.replaceState(history.state, '', path + location.hash)
  // Phones share the canonical address rather than the one on screen.
  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (canonical) {
    canonical.href = new URL(path, canonical.href).href
  }
}
