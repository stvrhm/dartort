import { on, ref } from 'remix/component'
import type { Handle } from 'remix/component'

import type { Texts } from '../texts.ts'
import { grid } from './cube/compositions.ts'

export interface Shared {
  /** The result to copy by hand; empty when it was already copied. */
  readonly text: string
}

export function ShareBox(
  handle: Handle<{
    readonly shared: Shared | null
    readonly close: () => void
    readonly texts: Texts
  }>,
) {
  return () => {
    let { shared, close, texts } = handle.props
    return (
      <div
        id="shareBox"
        hidden={!shared}
        mix={grid({ gutter: 'var(--spacing-s)', minItemSize: '100%' })}
      >
        <p id="shareStatus" role="status">
          {shared && (shared.text === '' ? texts.copied : texts.copyBelow)}
        </p>
        {shared && shared.text !== '' && (
          <textarea
            key={shared}
            id="shareText"
            readOnly
            rows={8}
            aria-label={texts.resultField}
            value={shared.text}
            mix={ref((el) => {
              el.focus()
              el.select()
            })}
          />
        )}
        <button id="shareClose" type="button" mix={on('click', close)}>
          {texts.close}
        </button>
      </div>
    )
  }
}
