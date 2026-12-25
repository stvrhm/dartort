import { on } from 'remix/component'
import type { Handle } from 'remix/component'
import type { Store } from '../store.ts'
import type { Language } from '../texts.ts'
import { cluster } from './cube/compositions.ts'

/** Each language is named in itself, so it can be found from the wrong one. */
const LANGUAGES: readonly { readonly value: Language; readonly label: string }[] = [
  { label: 'Deutsch', value: 'de' },
  { label: 'English', value: 'en' },
]

export function LanguageSwitch(handle: Handle<{ readonly store: Store }>) {
  let { store } = handle.props
  return () => (
    <div
      id="language"
      role="group"
      aria-label={store.texts.language}
      mix={cluster('var(--spacing-3xs)')}
    >
      {LANGUAGES.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          class="quiet"
          lang={value}
          aria-pressed={store.language === value ? 'true' : 'false'}
          mix={on('click', () => store.setLanguage(value))}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
