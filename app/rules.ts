// The rules of every game. No DOM and no storage in here.

export type Mode = '301' | '501' | 'half' | 'cricket'
/** One dart: number and multiplier. n is 0 for a miss and 25 for the bull. */
export interface Dart {
  readonly n: number
  readonly m: number
}
export interface Game {
  readonly mode?: Mode // Missing in games saved before Half-it existed
  readonly names: readonly string[]
  readonly throws: readonly Dart[]
  readonly doubleIn?: boolean
  readonly doubleOut?: boolean
  readonly cutThroat?: boolean
  readonly started?: number
}
/** Hits per number, up to the three that close it. */
type Marks = Readonly<Record<number, number>>
/** What happened in the previous turn. */
interface LastTurn {
  readonly player: number
  readonly total: number
  readonly bust?: boolean
  readonly halved?: boolean
  readonly hits?: number
}
/** Everything the screen needs to know, whatever the game. */
export interface GameState {
  readonly scores: readonly number[]
  readonly player: number
  readonly darts: readonly Dart[]
  readonly winners: readonly number[] | null
  readonly last: LastTurn | null
  readonly thrown: readonly number[]
  readonly earned: readonly number[]
  readonly needsDouble?: boolean // 301 and 501 with double in
  readonly round?: number // Half-it
  readonly marks?: readonly Marks[] // Cricket
}
export type CricketState = GameState & { readonly marks: readonly Marks[] }
export type StatsFilter = 'all' | 'x01' | 'half' | 'cricket'
export interface PlayerStats {
  readonly name: string
  readonly wins: number
  readonly played: number
  readonly thrown: number
  readonly earned: number
  readonly rank: number
  readonly average: string
}

/** A state while it is being worked out: the same fields, but writable. */
type Draft<T> = {
  -readonly [K in keyof T]: T[K] extends readonly (infer Item)[] ? Item[] : T[K]
}

export const BULL = 25
const TREBLE = 3
export const DARTS_PER_TURN = 3
/** Hits it takes to close a number in Cricket. */
export const HITS_TO_CLOSE = 3
const START_301 = 301
const START_501 = 501
const HALF_START = 40
const HIGHEST_DART = 60

function zeros(count: number): number[] {
  return Array.from({ length: count }, () => 0)
}

// The game is just a list of throws; every score is derived by replaying it, so undo is a pop.
export function replay(
  playerCount: number,
  doubleOut: boolean,
  throws: readonly Dart[],
  doubleIn = false,
  startScore = START_301,
) {
  let s: Draft<Omit<GameState, 'winners' | 'earned'>> & { winner: number | null } = {
    darts: [],
    last: null,
    player: 0,
    scores: zeros(playerCount).map(() => startScore),
    thrown: zeros(playerCount),
    winner: null,
  }
  let start = startScore
  function endTurn(bust: boolean) {
    s.last = { bust, player: s.player, total: start - s.scores[s.player] }
    s.player = (s.player + 1) % playerCount
    s.darts = []
    start = s.scores[s.player]
  }
  for (let t of throws) {
    if (s.winner !== null) {
      break
    }
    // Nobody can bust in their opening turn, so the starting score always means "not in yet".
    let counts = !doubleIn || s.scores[s.player] < startScore || t.m === 2
    let left = s.scores[s.player] - (counts ? t.n * t.m : 0)
    s.darts.push(t)
    s.thrown[s.player]++
    let bust = left < 0 || (doubleOut && (left === 1 || (left === 0 && t.m !== 2)))
    if (bust) {
      s.scores[s.player] = start
      endTurn(true)
    } else {
      s.scores[s.player] = left
      if (left === 0) {
        s.winner = s.player
      } else if (s.darts.length === DARTS_PER_TURN) {
        endTurn(false)
      }
    }
  }
  return s
}

interface RatedDart extends Dart {
  readonly cost: number
}
const EASY_DOUBLES: Readonly<Record<number, number>> = {
  10: 0.3,
  12: 0.3,
  16: 0.1,
  18: 0.3,
  20: 0,
  4: 0.3,
  8: 0.2,
}
function rateNumber(n: number): RatedDart[] {
  let doubleCost = EASY_DOUBLES[n] ?? (n % 2 === 0 ? 0.5 : 0.8)
  return [
    { cost: 1, m: 1, n },
    { cost: 3 + doubleCost, m: 2, n },
    { cost: 4 + (20 - n) / 10, m: TREBLE, n },
  ]
}
// Every scoring dart, highest value first, with a rough difficulty for ranking suggestions.
export const DARTS: readonly RatedDart[] = [
  ...Array.from({ length: 20 }, (_, i) => rateNumber(i + 1)).flat(),
  { cost: 3, m: 1, n: BULL },
  { cost: 6, m: 2, n: BULL },
].sort((a, b) => {
  let byValue = b.n * b.m - a.n * a.m
  return byValue === 0 ? a.cost - b.cost : byValue
})

type Route = readonly RatedDart[]

function findRoutes(score: number, dartsLeft: number, doubleOut: boolean): Route[] {
  let routes: Route[] = []
  function search(left: number, route: Route, from: number) {
    for (let i = from; i < DARTS.length; i++) {
      let d = DARTS[i]
      let rest = left - d.n * d.m
      if (rest > 0 && route.length + 1 < dartsLeft) {
        search(rest, [...route, d], i)
      }
      if (rest === 0 && !doubleOut) {
        routes.push([...route, d])
      }
    }
    // With double out the last dart is a double, whatever its value compared to the others.
    if (doubleOut) {
      let last = DARTS.find((d) => d.m === 2 && d.n * 2 === left)
      if (last) {
        routes.push([...route, last])
      }
    }
  }
  if (score <= HIGHEST_DART * dartsLeft) {
    search(score, [], 0)
  }
  return routes
}

// Best ways to finish from this score this turn, as lists of darts; empty if it can't be done.
export function finishes(
  score: number,
  dartsLeft: number,
  doubleOut: boolean,
): readonly (readonly Dart[])[] {
  // Double out: fewest darts first, as is usual. Otherwise two easy singles beat one double.
  let costPerDart = doubleOut ? 100 : 0.5
  function cost(route: Route) {
    let total = 0
    for (let d of route) {
      total += d.cost + costPerDart
    }
    return total
  }
  let routes = findRoutes(score, dartsLeft, doubleOut).sort((a, b) => cost(a) - cost(b))
  if (routes.length === 0) {
    return []
  }
  let fewest = routes[0].length
  let different = new Map<string, Route>() // The same darts in another order are not a new suggestion
  for (let route of routes) {
    let key = route
      .map((d) => DARTS.indexOf(d))
      .sort((a, b) => a - b)
      .join()
    if (route.length <= fewest && !different.has(key)) {
      different.set(key, route)
    }
  }
  return [...different.values()].slice(0, fewest === DARTS_PER_TURN ? 2 : 3)
}

interface HalfTarget {
  /** The number to hit, or the ring when any number will do. */
  readonly aim: number | 'double' | 'treble'
  readonly hit: (t: Dart) => boolean
}
function numberTarget(n: number): HalfTarget {
  return { aim: n, hit: (t) => t.n === n }
}
export const HALF_TARGETS: readonly HalfTarget[] = [
  numberTarget(15),
  numberTarget(16),
  { aim: 'double', hit: (t) => t.m === 2 },
  numberTarget(17),
  numberTarget(18),
  { aim: 'treble', hit: (t) => t.m === TREBLE },
  numberTarget(19),
  numberTarget(20),
  numberTarget(BULL),
]
export function replayHalf(playerCount: number, throws: readonly Dart[]) {
  let s: Draft<GameState & { readonly round: number }> = {
    darts: [],
    earned: zeros(playerCount),
    last: null,
    player: 0,
    round: 0,
    scores: zeros(playerCount).map(() => HALF_START),
    thrown: zeros(playerCount),
    winners: null,
  }
  let hits = 0
  let total = 0
  for (let t of throws) {
    if (s.winners) {
      break
    }
    s.darts.push(t)
    s.thrown[s.player]++
    if (HALF_TARGETS[s.round].hit(t)) {
      hits++
      total += t.n * t.m
      s.scores[s.player] += t.n * t.m
      s.earned[s.player] += t.n * t.m
    }
    if (s.darts.length < DARTS_PER_TURN) {
      continue
    }
    if (hits === 0) {
      s.scores[s.player] = Math.ceil(s.scores[s.player] / 2)
    }
    s.last = { halved: hits === 0, player: s.player, total }
    s.darts = []
    hits = 0
    total = 0
    s.player = (s.player + 1) % playerCount
    if (s.player === 0 && ++s.round === HALF_TARGETS.length) {
      let best = Math.max(...s.scores)
      s.winners = s.scores.flatMap((x, i) => (x === best ? [i] : []))
      s.player = s.winners[0]
    }
  }
  return s
}

export const CRICKET_NUMBERS = [20, 19, 18, 17, 16, 15, BULL]
export function replayCricket(
  playerCount: number,
  throws: readonly Dart[],
  cutThroat = false,
): CricketState {
  let marks = Array.from({ length: playerCount }, (): Record<number, number> =>
    Object.fromEntries(CRICKET_NUMBERS.map((n) => [n, 0])),
  )
  let s: Draft<GameState> = {
    darts: [],
    earned: zeros(playerCount),
    last: null,
    player: 0,
    scores: zeros(playerCount),
    thrown: zeros(playerCount),
    winners: null,
  }
  let hits = 0
  let total = 0

  // Adds a dart that hit one of the Cricket numbers.
  function score(t: Dart) {
    let mine = marks[s.player]
    let closing = Math.min(t.m, HITS_TO_CLOSE - mine[t.n])
    let extra = t.m - closing
    mine[t.n] += closing
    let open = [...marks.keys()].filter((i) => i !== s.player && marks[i][t.n] < HITS_TO_CLOSE)
    let scoring = open.length > 0 ? extra : 0
    hits += closing + scoring
    s.earned[s.player] += closing + scoring
    for (let i of cutThroat ? open : [s.player]) {
      total += scoring * t.n
      s.scores[i] += scoring * t.n
    }
  }
  // In cut-throat, a dart can also hand the win to someone who has already closed everything.
  function findWinner() {
    let best = cutThroat ? Math.min(...s.scores) : Math.max(...s.scores)
    function won(i: number) {
      return s.scores[i] === best && CRICKET_NUMBERS.every((n) => marks[i][n] === HITS_TO_CLOSE)
    }
    return won(s.player) ? s.player : s.scores.findIndex((_, i) => won(i))
  }

  for (let t of throws) {
    s.darts.push(t)
    s.thrown[s.player]++
    if (CRICKET_NUMBERS.includes(t.n)) {
      score(t)
      let winner = findWinner()
      if (winner !== -1) {
        s.winners = [winner]
        s.player = winner
        break
      }
    }
    if (s.darts.length === DARTS_PER_TURN) {
      s.last = { hits, player: s.player, total }
      s.darts = []
      hits = 0
      total = 0
      s.player = (s.player + 1) % playerCount
    }
  }
  return { ...s, marks }
}

// What a number means for a player: still open, closed and scoring, or done (closed with nobody left to score on).
export function cricketStatus(s: CricketState, i: number, n: number): 'open' | 'scoring' | 'done' {
  if (s.marks[i][n] < HITS_TO_CLOSE) {
    return 'open'
  }
  return s.marks.some((m, j) => j !== i && m[n] < HITS_TO_CLOSE) ? 'scoring' : 'done'
}

// What the player still needs in order to win: numbers to close and points to make up.
export function cricketNeeds(s: CricketState, i: number, cutThroat = false) {
  return {
    numbers: CRICKET_NUMBERS.filter((n) => s.marks[i][n] < HITS_TO_CLOSE).length,
    points: cutThroat ? s.scores[i] - Math.min(...s.scores) : Math.max(...s.scores) - s.scores[i],
  }
}

// Average per three darts; busted darts count as thrown but earn nothing.
function average(earned: number, thrown: number) {
  return thrown === 0 ? '–' : ((earned * DARTS_PER_TURN) / thrown).toFixed(1)
}
export function averageText(s: Pick<GameState, 'thrown' | 'earned'>, i: number) {
  return average(s.earned[i], s.thrown[i])
}

export function stateOf(g: Game): GameState {
  if (g.mode === 'cricket') {
    return replayCricket(g.names.length, g.throws, g.cutThroat)
  }
  if (g.mode === 'half') {
    return replayHalf(g.names.length, g.throws)
  }
  let startScore = g.mode === '501' ? START_501 : START_301
  let s = replay(g.names.length, g.doubleOut === true, g.throws, g.doubleIn, startScore)
  return {
    ...s,
    earned: s.scores.map((x) => startScore - x),
    needsDouble: g.doubleIn === true && s.scores[s.player] === startScore,
    winners: s.winner === null ? null : [s.winner],
  }
}

type Tally = Draft<Omit<PlayerStats, 'average' | 'rank'>>

// Adds one finished game to the players' totals.
function countGame(players: Map<string, Tally>, g: Game, s: GameState, winners: readonly number[]) {
  let played = new Set<Tally>()
  let won = new Set<Tally>() // A name used twice in one game still counts once
  for (let [i, name] of g.names.entries()) {
    let key = name.trim().toLowerCase()
    let p = players.get(key) ?? { earned: 0, name, played: 0, thrown: 0, wins: 0 }
    players.set(key, p)
    p.name = name // Latest spelling
    p.thrown += s.thrown[i]
    p.earned += s.earned[i]
    played.add(p)
    if (winners.includes(i)) {
      won.add(p)
    }
  }
  for (let p of played) {
    p.played++
  }
  for (let p of won) {
    p.wins++
  }
}

function filterOf(g: Game): StatsFilter {
  return g.mode === 'half' || g.mode === 'cricket' ? g.mode : 'x01'
}

// Wins and averages per player over finished games with at least two players.
// Filter 'x01' is 301 and 501. Names match regardless of case.
export function allTimeStats(games: readonly Game[], filter: StatsFilter): readonly PlayerStats[] {
  let players = new Map<string, Tally>()
  for (let g of games) {
    if (g.names.length >= 2 && (filter === 'all' || filter === filterOf(g))) {
      let s = stateOf(g)
      if (s.winners) {
        countGame(players, g, s, s.winners)
      }
    }
  }
  // Most wins first; with equal wins, whoever needed fewer games.
  let sorted = [...players.values()].sort((a, b) => {
    if (a.wins !== b.wins) {
      return b.wins - a.wins
    }
    return a.played === b.played ? a.name.localeCompare(b.name) : a.played - b.played
  })
  return sorted.map((p) => ({
    average: average(p.earned, p.thrown),
    earned: p.earned,
    name: p.name,
    played: p.played,
    // Equal records share a rank.
    rank: sorted.findIndex((other) => other.wins === p.wins && other.played === p.played) + 1,
    thrown: p.thrown,
    wins: p.wins,
  }))
}
