import { on } from 'remix/component'
import type { Handle } from 'remix/component'
import { dartLabel } from '../format.ts'
import { BULL, CRICKET_NUMBERS } from '../rules.ts'
import type { CricketState, Dart } from '../rules.ts'
import type { Texts } from '../texts.ts'
import { numberStatus } from './cricket.tsx'
import { DOUBLE, TREBLE } from './pad.tsx'

function dartsAt(n: number): readonly Dart[] {
  let multipliers = n === BULL ? [1, DOUBLE] : [1, DOUBLE, TREBLE]
  return multipliers.map((m) => ({ m, n }))
}
function dartName({ m, n }: Dart, texts: Texts) {
  if (n === BULL) {
    return m === DOUBLE ? texts.bullseye : texts.outerBull
  }
  return `${texts.multipliers[m]} ${n}`
}

/**
 * The number pad for Cricket: a button for every dart that can count, so each takes one tap. It
 * also shows the current player's marks, in place of the tally.
 */
export function CricketPad(
  handle: Handle<{
    readonly s: CricketState
    readonly cutThroat: boolean
    readonly over: boolean
    /** The computer is throwing. */
    readonly waiting: boolean
    readonly texts: Texts
    readonly counts: (dart: Dart) => boolean
    readonly hit: (n: number, m: number) => void
  }>,
) {
  return () => {
    let { s, cutThroat, over, waiting, texts, counts } = handle.props
    return (
      <div
        id="pad"
        role="group"
        aria-label={texts.pad}
        class={`cricket${over || waiting ? ' over' : ''}`}
      >
        {CRICKET_NUMBERS.map((n) => {
          let { mark, name, spoken, state, status } = numberStatus({ cutThroat, n, s, texts })
          return (
            <div key={n} class="number" role="group" aria-label={`${name}: ${spoken}`}>
              <div class={`status ${status}`} aria-hidden="true">
                <span class="num">{name}</span>
                <span class="mark">{mark}</span>
                <span class="state">{state}</span>
              </div>
              {dartsAt(n).map((dart) => (
                <button
                  key={dart.m}
                  type="button"
                  class={`key${counts(dart) ? '' : ' off'}`}
                  aria-label={dartName(dart, texts)}
                  mix={on('click', () => handle.props.hit(dart.n, dart.m))}
                >
                  {dartLabel(dart, texts)}
                </button>
              ))}
            </div>
          )
        })}
      </div>
    )
  }
}
