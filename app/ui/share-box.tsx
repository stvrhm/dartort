import { on, ref } from 'remix/component'
import type { Handle } from 'remix/component'

import { grid } from './cube/compositions.ts'

export interface Shared {
  readonly status: string
  /** The result to copy by hand; empty when it was already copied. */
  readonly text: string
}

export function ShareBox(
  handle: Handle<{ readonly shared: Shared | null; readonly close: () => void }>,
) {
  return () => {
    let { shared, close } = handle.props
    return (
      <div
        id="shareBox"
        hidden={!shared}
        mix={grid({ gutter: 'var(--spacing-s)', minItemSize: '100%' })}
      >
        <p id="shareStatus" role="status">
          {shared?.status}
        </p>
        {shared && shared.text !== '' && (
          <textarea
            key={shared}
            id="shareText"
            readOnly
            rows={8}
            aria-label="Result to copy"
            value={shared.text}
            mix={ref((el) => {
              el.focus()
              el.select()
            })}
          />
        )}
        <button id="shareClose" type="button" mix={on('click', close)}>
          Close
        </button>
      </div>
    )
  }
}
