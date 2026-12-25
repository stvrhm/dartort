import { on } from 'remix/component'
import type { Handle } from 'remix/component'
import type { Dart } from '../rules.ts'
import type { Texts } from '../texts.ts'

function point(r: number, deg: number) {
  let a = (deg * Math.PI) / 180
  return [(r * Math.sin(a)).toFixed(2), (-r * Math.cos(a)).toFixed(2)]
}
function wedge(r1: number, r2: number, mid: number) {
  function pt(r: number, deg: number) {
    return point(r, deg).join(' ')
  }
  return `M${pt(r1, mid - 9)}L${pt(r2, mid - 9)}A${r2} ${r2} 0 0 1 ${pt(r2, mid + 9)}L${pt(r1, mid + 9)}A${r1} ${r1} 0 0 0 ${pt(r1, mid - 9)}Z`
}

const NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
// Double and treble rings are wider than on a real board, so they are easy to tap.
const RINGS = [
  [20, 88, 1],
  [88, 110, 3],
  [110, 148, 1],
  [148, 172, 2],
] as const
// Singles alternate dark and light around the board, doubles and trebles red and green.
function segmentColor(m: number, dark: boolean) {
  if (m === 1) {
    return dark ? '#23282c' : '#e9dcb8'
  }
  return dark ? '#c5342f' : '#1d8a50'
}
const WEDGES = NUMBERS.map((n, i) => {
  let dark = i % 2 === 0
  let [x, y] = point(185, i * 18)
  return {
    n,
    segments: RINGS.map(([r1, r2, m]) => ({
      d: wedge(r1, r2, i * 18),
      fill: segmentColor(m, dark),
      m,
      n,
    })),
    x,
    y,
  }
})

/** The clickable dartboard. Segments for which `counts` is false are dimmed. */
export function Board(
  handle: Handle<{
    readonly over: boolean
    readonly texts: Texts
    readonly counts: (dart: Dart) => boolean
    readonly hit: (n: number, m: number) => void
  }>,
) {
  // Props shared by every clickable segment.
  function segment(n: number, m: number, label: string) {
    return {
      'aria-label': label,
      class: handle.props.counts({ m, n }) ? 'seg' : 'seg off',
      mix: [
        on<SVGElement, 'click'>('click', () => handle.props.hit(n, m)),
        on<SVGElement, 'keydown'>('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handle.props.hit(n, m)
          }
        }),
      ],
      role: 'button' as const,
      // Lowercase, because SVG attribute names are case-sensitive.
      tabindex: 0,
    }
  }

  return () => {
    let { over, texts } = handle.props
    return (
      <svg
        id="board"
        viewBox="-200 -200 400 400"
        role="group"
        aria-label={texts.board}
        class={over ? 'over' : ''}
      >
        {/* The number ring is a miss. It is for pointers only; keyboards and screen readers have the Miss button. */}
        <circle
          r={198}
          fill="#0b0d0f"
          class="ring"
          mix={on<SVGElement, 'click'>('click', () => handle.props.hit(0, 1))}
        />
        {WEDGES.map(({ n, x, y, segments }) => (
          <>
            {segments.map((s) => (
              <path
                d={s.d}
                fill={s.fill}
                {...segment(s.n, s.m, `${texts.multipliers[s.m]} ${s.n}`)}
              />
            ))}
            <text x={x} y={y}>
              {n}
            </text>
          </>
        ))}
        <circle r={24} fill="#1d8a50" {...segment(25, 1, texts.outerBull)} />
        <circle r={12} fill="#c5342f" {...segment(25, 2, texts.bullseye)} />
      </svg>
    )
  }
}
