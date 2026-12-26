import { on } from 'remix/component'
import type { Handle } from 'remix/component'
import { dartLabel } from '../format.ts'
import { BOARD_NUMBERS, BULL } from '../rules.ts'
import type { Dart } from '../rules.ts'
import type { Texts } from '../texts.ts'

export const DOUBLE = 2
export const TREBLE = 3
const NUMBERS = BOARD_NUMBERS.toSorted((a, b) => a - b)

/** Touch screens too small to hit the board's rings, upright or on their side. */
const PHONE = '(pointer: coarse) and (max-width: 40rem), (pointer: coarse) and (max-height: 30rem)'
export function isPhone() {
  return matchMedia(PHONE).matches
}

/**
 * Large buttons to enter darts with, instead of the board. Double or treble is chosen first and
 * holds for one dart. Buttons for which `counts` is false are dimmed.
 */
export function Pad(
  handle: Handle<{
    readonly over: boolean
    /** The computer is throwing. */
    readonly waiting: boolean
    readonly texts: Texts
    readonly counts: (dart: Dart) => boolean
    readonly hit: (n: number, m: number) => void
  }>,
) {
  /** What the player chose for this dart; null for the usual one. */
  let chosen: number | null = null

  /** Single, unless only doubles or only trebles count right now. */
  function usual() {
    let { counts } = handle.props
    return [1, DOUBLE, TREBLE].find((m) => [...NUMBERS, BULL].some((n) => counts({ m, n }))) ?? 1
  }
  function choose(m: number) {
    chosen = (chosen ?? usual()) === m ? 1 : m
    handle.update().catch(reportError)
  }
  function key(dart: Dart, label: string) {
    let { counts, hit, texts } = handle.props
    return (
      <button
        key={`${dart.n}-${dart.n === BULL ? dart.m : ''}`}
        type="button"
        class={`key${dart.n === BULL ? ' bull' : ''}${counts(dart) ? '' : ' off'}`}
        aria-label={label}
        mix={on('click', () => {
          chosen = null
          hit(dart.n, dart.m)
        })}
      >
        {dartLabel(dart, texts)}
      </button>
    )
  }

  return () => {
    let { over, waiting, texts } = handle.props
    let current = chosen ?? usual()
    return (
      <div id="pad" role="group" aria-label={texts.pad} class={over || waiting ? 'over' : ''}>
        <div class="multipliers">
          {[DOUBLE, TREBLE].map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={current === m ? 'true' : 'false'}
              mix={on('click', () => choose(m))}
            >
              {texts.multipliers[m]}
            </button>
          ))}
        </div>
        <div class="keys">
          {NUMBERS.map((n) => key({ m: current, n }, `${texts.multipliers[current]} ${n}`))}
          {key({ m: 1, n: BULL }, texts.outerBull)}
          {key({ m: 2, n: BULL }, texts.bullseye)}
        </div>
      </div>
    )
  }
}
