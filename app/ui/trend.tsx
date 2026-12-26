import type { Handle } from 'remix/component'
import type { Texts } from '../texts.ts'
import { flow } from './cube/compositions.ts'

const MOST_GAMES = 30
const WIDTH = 600
const HEIGHT = 160
const LABEL_WIDTH = 44
const DOT = 3.5
const TEXT_GAP = 8

/** A line through a player's latest results, oldest on the left; nothing until there are two. */
export function Trend(
  handle: Handle<{
    readonly title: string
    readonly values: readonly number[]
    readonly label: (value: number) => string
    readonly texts: Texts
  }>,
) {
  return () => {
    let { title, label, texts } = handle.props
    let values = handle.props.values.slice(-MOST_GAMES)
    if (values.length < 2) {
      return null
    }
    let low = Math.min(...values)
    let high = Math.max(...values)
    let points = values.map((value, i) => ({
      value,
      x: LABEL_WIDTH + (i * (WIDTH - LABEL_WIDTH - DOT)) / (values.length - 1),
      y: high === low ? HEIGHT / 2 : HEIGHT - ((value - low) / (high - low)) * HEIGHT,
    }))
    let spoken = texts.trendSpoken(values.length, label(values[0]), label(values.at(-1) ?? 0))
    return (
      <div mix={flow('var(--spacing-m)')}>
        <h3>{title}</h3>
        <svg
          id="trend"
          viewBox={`0 ${-TEXT_GAP} ${WIDTH} ${HEIGHT + 2 * TEXT_GAP}`}
          role="img"
          aria-label={spoken}
        >
          {(high === low
            ? [points[0]]
            : [
                { value: high, y: 0 },
                { value: low, y: HEIGHT },
              ]
          ).map(({ value, y }) => (
            <>
              <line x1={LABEL_WIDTH} x2={WIDTH} y1={y} y2={y} />
              <text x={LABEL_WIDTH - TEXT_GAP} y={y} text-anchor="end" dominant-baseline="central">
                {label(value)}
              </text>
            </>
          ))}
          <polyline points={points.map(({ x, y }) => `${x},${y}`).join(' ')} />
          {points.map(({ x, y, value }, i) => (
            <circle key={i} cx={x} cy={y} r={DOT}>
              <title>{label(value)}</title>
            </circle>
          ))}
        </svg>
      </div>
    )
  }
}
