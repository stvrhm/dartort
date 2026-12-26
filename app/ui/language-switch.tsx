import { on } from 'remix/component'
import type { Handle } from 'remix/component'
import { showLanguageInAddress } from '../address.ts'
import type { Store } from '../store.ts'
import { isLanguage } from '../texts.ts'
import type { Language } from '../texts.ts'

/** Each language is named in itself, so it can be found from the wrong one. */
const LANGUAGES: readonly { readonly value: Language; readonly label: string }[] = [
  { label: 'Deutsch', value: 'de' },
  { label: 'English', value: 'en' },
]

export function LanguageSwitch(handle: Handle<{ readonly store: Store }>) {
  let { store } = handle.props
  return () => (
    <select
      id="language"
      aria-label={store.texts.language}
      value={store.language}
      mix={on('change', (event) => {
        let { value } = event.currentTarget
        if (isLanguage(value)) {
          showLanguageInAddress(value)
          store.setLanguage(value)
        }
      })}
    >
      {LANGUAGES.map(({ value, label }) => (
        <option key={value} value={value} lang={value}>
          {label}
        </option>
      ))}
    </select>
  )
}
