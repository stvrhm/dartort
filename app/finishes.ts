// Which darts to throw: ways to finish, and what to leave when a finish is out of reach.
import { BULL, DARTS_PER_TURN, canEnd } from './rules.ts'
import type { Dart, Out } from './rules.ts'

const TREBLE = 3
const HIGHEST_DART = 60

/** How hard a double is to finish on. The usual ones can be halved again after a near miss. */
const DOUBLE_COSTS: Readonly<Record<number, number>> = {
  10: 0.3,
  12: 0.3,
  14: 0.5,
  16: 0,
  18: 0.3,
  2: 0.9,
  20: 0,
  4: 0.5,
  6: 0.8,
  8: 0.2,
}
interface RatedDart extends Dart {
  /** Cost of scoring with it on the way: a treble that misses still scores the single. */
  readonly setup: number
  /** Cost of ending on it, where a near miss is worth nothing. */
  readonly end: number
}
function rateNumber(n: number): RatedDart[] {
  return [
    { end: 1, m: 1, n, setup: 1 },
    { end: 3 + (DOUBLE_COSTS[n] ?? 1), m: 2, n, setup: 4 },
    { end: 4 + (20 - n) / 10, m: TREBLE, n, setup: 2 + (20 - n) / 10 },
  ]
}
// Every scoring dart, highest value first; of equal ones, the easier to score with.
export const DARTS: readonly RatedDart[] = [
  ...Array.from({ length: 20 }, (_, i) => rateNumber(i + 1)).flat(),
  { end: 3, m: 1, n: BULL, setup: 2.5 },
  { end: 6, m: 2, n: BULL, setup: 4.5 },
].sort((a, b) => {
  let byValue = b.n * b.m - a.n * a.m
  return byValue === 0 ? a.setup - b.setup : byValue
})
/** Fewer darts are better, unless that means the bull. With any finish, two easy singles beat one double. */
function dartCost(out: Out) {
  return out === 'any' ? 0.5 : 1.3
}

type Route = readonly RatedDart[]

function findRoutes(score: number, dartsLeft: number, out: Out): Route[] {
  let routes: Route[] = []
  function search(left: number, route: Route, from: number) {
    // The last dart may break the order of the others, because only some darts can end a game.
    for (let last of DARTS) {
      if (last.n * last.m === left && canEnd(last, out)) {
        routes.push([...route, last])
      }
    }
    if (route.length + 1 === dartsLeft) {
      return
    }
    for (let i = from; i < DARTS.length; i++) {
      let d = DARTS[i]
      let rest = left - d.n * d.m
      if (rest > 0) {
        search(rest, [...route, d], i)
      }
    }
  }
  if (score > 0 && score <= HIGHEST_DART * dartsLeft) {
    search(score, [], 0)
  }
  return routes
}

function finishCost(route: Route, out: Out) {
  let total = route.length * dartCost(out)
  for (let [i, d] of route.entries()) {
    total += i === route.length - 1 ? d.end : d.setup
  }
  return total
}

// Best ways to finish from this score this turn, as lists of darts; empty if it can't be done.
export function finishes(score: number, dartsLeft: number, out: Out): readonly (readonly Dart[])[] {
  let routes = findRoutes(score, dartsLeft, out)
    .map((route) => ({ cost: finishCost(route, out), route }))
    .sort((a, b) => a.cost - b.cost)
    .map(({ route }) => route)
  if (routes.length === 0) {
    return []
  }
  let longest = routes[0].length
  let different = new Map<string, Route>() // The same darts in another order are not a new suggestion
  for (let route of routes) {
    let key = route
      .map((d) => DARTS.indexOf(d))
      .sort((a, b) => a - b)
      .join()
    if (route.length <= longest && !different.has(key)) {
      different.set(key, route)
    }
  }
  return [...different.values()].slice(0, longest === DARTS_PER_TURN ? 2 : 3)
}

/** Whether one dart can finish this score, which makes it a dart at a double. */
export function canFinishNow(score: number, out: Out) {
  return DARTS.some((d) => d.n * d.m === score && canEnd(d, out))
}

// Doubles and the bullseye are never worth the risk just to leave something.
const LEAVE_DARTS = DARTS.filter((d) => d.m !== 2)
const HIGHEST_TO_LEAVE_FROM = 180
const leaveCosts = new Map<string, number>()
/** How hard the next turn's finish is; infinite when there is none. */
function leaveCost(score: number, out: Out) {
  let key = `${out} ${score}`
  let cost = leaveCosts.get(key)
  if (cost === undefined) {
    cost = Math.min(
      ...findRoutes(score, DARTS_PER_TURN, out).map((route) => finishCost(route, out)),
    )
    leaveCosts.set(key, cost)
  }
  return cost
}

export interface Leave {
  readonly darts: readonly Dart[]
  readonly left: number
}
// The easiest way to use up this turn's darts and leave a good finish; null while that is far off.
export function bestLeave(score: number, dartsLeft: number, out: Out): Leave | null {
  if (score > HIGHEST_TO_LEAVE_FROM) {
    return null
  }
  let best: Leave | null = null
  let lowest = Infinity
  function search(left: number, route: Route, cost: number, from: number) {
    if (cost >= lowest) {
      return
    }
    if (route.length === dartsLeft) {
      let total = cost + leaveCost(left, out)
      if (total < lowest) {
        lowest = total
        best = { darts: route, left }
      }
      return
    }
    for (let i = from; i < LEAVE_DARTS.length; i++) {
      let d = LEAVE_DARTS[i]
      let rest = left - d.n * d.m
      if (rest > 0) {
        search(rest, [...route, d], cost + d.setup, i)
      }
    }
  }
  search(score, [], 0, 0)
  return best
}
