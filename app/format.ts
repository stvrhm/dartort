// Turns games into the words shown on screen and in shared results.
import { BULL, CRICKET_NUMBERS, HITS_TO_CLOSE, averageText, stateOf } from './rules.ts'
import type { Dart, Game, GameState } from './rules.ts'

const MULTIPLIER_LETTERS = ['', '', 'D', 'T']

export function dartLabel(t: Dart) {
  if (t.n === 0) {
    return 'Miss'
  }
  if (t.n === BULL) {
    return t.m === 2 ? 'Bull 50' : '25'
  }
  return `${MULTIPLIER_LETTERS[t.m]}${t.n}`
}

export function resultText(g: Game, s: GameState) {
  if (!s.winners) {
    return 'In progress'
  }
  return s.winners.length > 1
    ? `Tie: ${s.winners.map((i) => g.names[i]).join(', ')}`
    : `${g.names[s.winners[0]]} wins!`
}

export function modeName(g: Game) {
  if (g.mode === 'half') {
    return 'Half-it'
  }
  if (g.mode === 'cricket') {
    return g.cutThroat === true ? 'Cut-throat Cricket' : 'Cricket'
  }
  let parts = [g.mode === '501' ? '501' : '301']
  if (g.doubleIn === true) {
    parts.push('double in')
  }
  if (g.doubleOut === true) {
    parts.push('double out')
  }
  return parts.join(', ')
}

/** When the game started; empty for old games that didn't record it. */
export function dateText(g: Game) {
  return g.started === undefined
    ? ''
    : new Date(g.started).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

/** The parts that have any text, joined. */
export function joinText(parts: readonly string[], separator: string) {
  return parts.filter((part) => part !== '').join(separator)
}

function closedCount(s: GameState, i: number) {
  let marks = s.marks?.[i]
  return marks ? CRICKET_NUMBERS.filter((n) => marks[n] === HITS_TO_CLOSE).length : 0
}

interface Ranked {
  readonly i: number
  readonly rank: number
}

/** Players from best to worst; equal results share a rank. */
export function ranking(g: Game, s: GameState): readonly Ranked[] {
  let lowWins = g.mode === 'cricket' ? g.cutThroat === true : g.mode !== 'half'
  // Negative when player a did better than player b, 0 when they are level.
  function compare(a: number, b: number) {
    let wins = Number(s.winners?.includes(b) ?? false) - Number(s.winners?.includes(a) ?? false)
    if (wins !== 0) {
      return wins
    }
    let points = lowWins ? s.scores[a] - s.scores[b] : s.scores[b] - s.scores[a]
    return points === 0 ? closedCount(s, b) - closedCount(s, a) : points
  }
  let order = [...g.names.keys()].sort(compare)
  return order.map((i) => ({ i, rank: order.findIndex((other) => compare(other, i) === 0) + 1 }))
}

function scoreText(g: Game, s: GameState, i: number) {
  if (s.marks) {
    return `${s.scores[i]} points, ${closedCount(s, i)} of ${CRICKET_NUMBERS.length} closed`
  }
  return g.mode === 'half' ? `${s.scores[i]} points` : `${s.scores[i]} left`
}

export function shareText(g: Game) {
  let s = stateOf(g)
  let lines = ranking(g, s).map(
    ({ i, rank }) => `${rank}. ${g.names[i]}: ${scoreText(g, s, i)}, average ${averageText(s, i)}`,
  )
  return [
    joinText([`Darts ${modeName(g)}`, dateText(g)], ', '),
    resultText(g, s),
    '',
    ...lines,
  ].join('\n')
}
