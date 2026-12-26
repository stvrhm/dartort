// The computer opponent: picks a target like a player would, then misses it like one.
import { bestLeave, finishes } from './finishes.ts'
import {
  BOARD_NUMBERS,
  BULL,
  CRICKET_NUMBERS,
  DARTS_PER_TURN,
  HITS_TO_CLOSE,
  cricketStatus,
  outOf,
  stateOf,
} from './rules.ts'
import type { CricketState, Dart, Game, GameState } from './rules.ts'

const T20: Dart = { m: 3, n: 20 }
const D20: Dart = { m: 2, n: 20 }

// A real board, in millimetres from its centre.
const BULLSEYE = 6.35
const OUTER_BULL = 15.9
const TREBLE_FROM = 99
const TREBLE_TO = 107
const DOUBLE_FROM = 162
const DOUBLE_TO = 170
const LARGE_SINGLE = 134.5
const SEGMENT = (2 * Math.PI) / BOARD_NUMBERS.length

/** How far darts stray, in millimetres, for each average a computer can play 501 double out at. */
const SPREADS: Readonly<Record<number, number>> = {
  100: 6.4,
  30: 27,
  40: 21,
  50: 17,
  60: 13.5,
  70: 11.1,
  80: 9.1,
  90: 7.5,
}
export const BOT_AVERAGES = Object.keys(SPREADS).map(Number)
const DEFAULT_SPREAD = 17

function aimInCricket(g: Game, s: CricketState): Dart {
  let me = s.player
  let best = g.cutThroat === true ? Math.min(...s.scores) : Math.max(...s.scores)
  let status = new Map(CRICKET_NUMBERS.map((n) => [n, cricketStatus(s, me, n)]))
  let scoring = CRICKET_NUMBERS.find((n) => status.get(n) === 'scoring')
  let open = CRICKET_NUMBERS.find((n) => s.marks[me][n] < HITS_TO_CLOSE)
  let n = (s.scores[me] === best ? undefined : scoring) ?? open ?? scoring ?? BULL
  return { m: n === BULL ? 2 : 3, n }
}

/** The dart to go for now. */
export function aimFor(g: Game, s: GameState = stateOf(g)): Dart {
  if (s.marks) {
    return aimInCricket(g, { ...s, marks: s.marks })
  }
  if (s.target) {
    let { aim, onlyDouble } = s.target
    if (aim === 'double') {
      return D20
    }
    if (aim === 'treble') {
      return T20
    }
    return { m: onlyDouble === true || aim === BULL ? 2 : 3, n: aim }
  }
  if (s.needsDouble === true) {
    return D20
  }
  let score = s.left ?? s.scores[s.player]
  let dartsLeft = DARTS_PER_TURN - s.darts.length
  let out = g.mode === 'ladder' ? 'double' : outOf(g)
  let route = finishes(score, dartsLeft, out).at(0) ?? bestLeave(score, dartsLeft, out)?.darts
  return route?.[0] ?? T20
}

/** The dart that lands at a point; straight up is the 20, and x grows to the right. */
function dartAt(x: number, y: number): Dart {
  let distance = Math.hypot(x, y)
  if (distance <= OUTER_BULL) {
    return { m: distance <= BULLSEYE ? 2 : 1, n: BULL }
  }
  if (distance > DOUBLE_TO) {
    return { m: 1, n: 0 }
  }
  let segment = Math.round(Math.atan2(x, y) / SEGMENT)
  let n = BOARD_NUMBERS[(segment + BOARD_NUMBERS.length) % BOARD_NUMBERS.length]
  if (distance >= DOUBLE_FROM) {
    return { m: 2, n }
  }
  return { m: distance >= TREBLE_FROM && distance <= TREBLE_TO ? 3 : 1, n }
}

function aimDistance({ n, m }: Dart) {
  if (n === BULL) {
    return 0
  }
  if (m === 1) {
    return LARGE_SINGLE
  }
  return m === 2 ? (DOUBLE_FROM + DOUBLE_TO) / 2 : (TREBLE_FROM + TREBLE_TO) / 2
}

/** Where a dart at this target ends up for a computer that plays at this average. */
export function throwAt(aim: Dart, botAverage: number, random: () => number = Math.random): Dart {
  let distance = aimDistance(aim)
  let angle = aim.n === BULL ? 0 : BOARD_NUMBERS.indexOf(aim.n) * SEGMENT
  // Two normally distributed errors, made from two even random numbers (Box-Muller).
  let spread = (SPREADS[botAverage] ?? DEFAULT_SPREAD) * Math.sqrt(-2 * Math.log(1 - random()))
  let direction = 2 * Math.PI * random()
  return dartAt(
    distance * Math.sin(angle) + spread * Math.cos(direction),
    distance * Math.cos(angle) + spread * Math.sin(direction),
  )
}
