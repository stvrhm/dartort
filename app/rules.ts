// The rules of every game. No DOM and no storage in here.

/** The games counted down from a starting score. */
const START_SCORES = { '1001': 1001, '301': 301, '501': 501, '701': 701 } as const
type X01Mode = keyof typeof START_SCORES
/** Practice: checkouts from 121 up, Bob's 27, and every double in order. */
type PracticeMode = 'ladder' | 'bobs' | 'clock'
export type Mode = X01Mode | 'half' | 'cricket' | PracticeMode
/** What the last dart must be: anything, a double, or a double or treble. */
export type Out = 'any' | 'double' | 'master'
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
  readonly masterOut?: boolean
  readonly cutThroat?: boolean
  readonly started?: number
  /** Legs that win a set, and sets that win the game; missing means one. */
  readonly legs?: number
  readonly sets?: number
  /** For each player the average a computer plays at, or null for a person. */
  readonly bots?: readonly (number | null)[]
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
  /** This turn won a leg or a set, and the game goes on. */
  readonly won?: 'leg' | 'set'
  /** Bob's 27: every dart missed, so the total was taken away. */
  readonly lost?: boolean
  /** Checkout ladder: how the attempt ended; the total is the next score to finish. */
  readonly attempt?: 'finished' | 'failed'
}
/** One player's darts in a row in 301 and its longer versions. */
interface Turn {
  readonly player: number
  /** What was left before the first dart. */
  readonly before: number
  readonly darts: readonly Dart[]
  /** Points that counted; none after a bust. */
  readonly total: number
}
/** A leg, as the statistics need it. */
interface Leg {
  readonly winner: number | null
  readonly turns: readonly Turn[]
}
/** Where a game of several legs stands. */
interface MatchState {
  /** Legs won in the current set. */
  readonly legs: readonly number[]
  readonly sets: readonly number[]
  /** The current leg and set, counted from 1. */
  readonly leg: number
  readonly set: number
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
  readonly round?: number // Games with a target per round
  readonly target?: Target // What the current dart has to hit, in the same games
  readonly left?: number // Checkout ladder: what is left to finish; the scores are the ladder
  readonly attemptLeft?: number // Checkout ladder: darts left in this attempt
  readonly legs?: readonly Leg[] // Games with legs; Cricket has no turns in them
  readonly match?: MatchState // Games of more than one leg
  readonly marks?: readonly Marks[] // Cricket
}
export type CricketState = GameState & { readonly marks: readonly Marks[] }

/** A state while it is being worked out: the same fields, but writable. */
type Draft<T> = {
  -readonly [K in keyof T]: T[K] extends readonly (infer Item)[] ? Item[] : T[K]
}

export const BULL = 25
const TREBLE = 3
export const DARTS_PER_TURN = 3
/** The numbers around the board, clockwise from the top. */
export const BOARD_NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
/** Hits it takes to close a number in Cricket. */
export const HITS_TO_CLOSE = 3
const HALF_START = 40

function zeros(count: number): number[] {
  return Array.from({ length: count }, () => 0)
}

export function outOf(g: Game): Out {
  if (g.masterOut === true) {
    return 'master'
  }
  return g.doubleOut === true ? 'double' : 'any'
}
/** Whether a game may end on this dart. */
export function canEnd(t: Dart, out: Out) {
  if (out === 'any') {
    return true
  }
  return out === 'double' ? t.m === 2 : t.m >= 2
}
/** Whether a dart that leaves this much is a bust. */
function isBust(left: number, t: Dart, out: Out) {
  return left < 0 || (left === 1 && out !== 'any') || (left === 0 && !canEnd(t, out))
}

interface X01Rules {
  readonly start: number
  readonly doubleIn?: boolean
  readonly out?: Out
}
// The game is just a list of throws; every score is derived by replaying it, so undo is a pop.
// Every replay stops at the winning dart and starts with the player `first`.
export function replayX01(
  playerCount: number,
  throws: readonly Dart[],
  { start: startScore, doubleIn = false, out = 'any' }: X01Rules,
  first = 0,
) {
  let turns: Turn[] = []
  let s: Draft<Omit<GameState, 'winners' | 'earned'>> & { winner: number | null } = {
    darts: [],
    last: null,
    player: first,
    scores: zeros(playerCount).map(() => startScore),
    thrown: zeros(playerCount),
    winner: null,
  }
  let start = startScore
  function recordTurn() {
    let total = start - s.scores[s.player]
    turns.push({ before: start, darts: s.darts, player: s.player, total })
    return total
  }
  function endTurn(bust: boolean) {
    s.last = { bust, player: s.player, total: recordTurn() }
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
    if (isBust(left, t, out)) {
      s.scores[s.player] = start
      endTurn(true)
    } else {
      s.scores[s.player] = left
      if (left === 0) {
        s.winner = s.player
        recordTurn()
      } else if (s.darts.length === DARTS_PER_TURN) {
        endTurn(false)
      }
    }
  }
  return { ...s, turns }
}

interface Target {
  /** The number to hit, or the ring when any number will do. */
  readonly aim: number | 'double' | 'treble'
  /** Only the double of that number will do. */
  readonly onlyDouble?: boolean
  readonly hit: (t: Dart) => boolean
}
function numberTarget(n: number): Target {
  return { aim: n, hit: (t) => t.n === n }
}
export const HALF_TARGETS: readonly Target[] = [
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
/** Everyone with the highest score. */
function highest(scores: readonly number[]) {
  let best = Math.max(...scores)
  return scores.flatMap((score, i) => (score === best ? [i] : []))
}
export function replayHalf(playerCount: number, throws: readonly Dart[]) {
  let s: Draft<GameState & { readonly round: number }> = {
    darts: [],
    earned: zeros(playerCount),
    last: null,
    player: 0,
    round: 0,
    scores: zeros(playerCount).map(() => HALF_START),
    target: HALF_TARGETS[0],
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
      s.winners = highest(s.scores)
      s.player = s.winners[0]
    }
    s.target = HALF_TARGETS[s.round]
  }
  return s
}

/** Practice on doubles: D1 to D20, then the bullseye. */
export const DOUBLE_TARGETS: readonly Target[] = [
  ...Array.from({ length: 20 }, (_, i) => i + 1),
  BULL,
].map((n) => ({ aim: n, hit: (t) => t.n === n && t.m === 2, onlyDouble: true }))

const BOBS_START = 27
/** Bob's 27: a hit double adds its value, three misses take it away. At zero or less a player is out. */
function replayBobs(playerCount: number, throws: readonly Dart[]): GameState {
  let s: Draft<GameState & { readonly round: number }> = {
    darts: [],
    earned: zeros(playerCount),
    last: null,
    player: 0,
    round: 0,
    scores: zeros(playerCount).map(() => BOBS_START),
    target: DOUBLE_TARGETS[0],
    thrown: zeros(playerCount),
    winners: null,
  }
  function nextPlayer() {
    do {
      s.player++
      if (s.player === playerCount) {
        s.player = 0
        s.round++
      }
    } while (s.round < DOUBLE_TARGETS.length && s.scores[s.player] <= 0)
    if (s.round === DOUBLE_TARGETS.length) {
      s.winners = highest(s.scores)
      s.player = s.winners[0]
    }
    s.target = DOUBLE_TARGETS[s.round]
  }
  let hits = 0
  for (let t of throws) {
    if (s.winners) {
      break
    }
    let value = Number(DOUBLE_TARGETS[s.round].aim) * 2
    s.darts.push(t)
    s.thrown[s.player]++
    if (DOUBLE_TARGETS[s.round].hit(t)) {
      hits++
      s.earned[s.player]++
      s.scores[s.player] += value
    }
    if (s.darts.length === DARTS_PER_TURN) {
      let lost = hits === 0
      if (lost) {
        s.scores[s.player] -= value
      }
      s.last = { lost, player: s.player, total: lost ? value : hits * value }
      s.darts = []
      hits = 0
      nextPlayer()
    }
  }
  return s
}

/** Every double in order; a hit moves on to the next at once. The score is how many are done. */
function replayClock(playerCount: number, throws: readonly Dart[]): GameState {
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
  for (let t of throws) {
    if (s.winners) {
      break
    }
    s.darts.push(t)
    s.thrown[s.player]++
    if (DOUBLE_TARGETS[s.scores[s.player]].hit(t)) {
      hits++
      s.earned[s.player]++
      s.scores[s.player]++
    }
    if (s.scores[s.player] === DOUBLE_TARGETS.length) {
      s.winners = [s.player]
    } else if (s.darts.length === DARTS_PER_TURN) {
      s.last = { hits, player: s.player, total: hits }
      s.darts = []
      hits = 0
      s.player = (s.player + 1) % playerCount
    }
  }
  return { ...s, round: s.scores[s.player], target: DOUBLE_TARGETS[s.scores[s.player]] }
}

const LADDER_START = 121
export const LADDER_ATTEMPTS = 10
const DARTS_PER_ATTEMPT = 9
/** Checkout ladder: nine darts to finish on a double. A finish moves one up, a failure one down. */
function replayLadder(playerCount: number, throws: readonly Dart[]): GameState {
  let s: Draft<GameState & { readonly round: number }> = {
    darts: [],
    earned: zeros(playerCount),
    last: null,
    player: 0,
    round: 0,
    scores: zeros(playerCount).map(() => LADDER_START),
    thrown: zeros(playerCount),
    winners: null,
  }
  let left = LADDER_START
  let start = left // Of this turn, to go back to after a bust
  let turnsLeft = DARTS_PER_ATTEMPT / DARTS_PER_TURN

  function endAttempt(finished: boolean) {
    let next = finished ? s.scores[s.player] + 1 : Math.max(LADDER_START, s.scores[s.player] - 1)
    s.scores[s.player] = next
    s.last = { attempt: finished ? 'finished' : 'failed', player: s.player, total: next }
    s.player = (s.player + 1) % playerCount
    if (s.player === 0 && ++s.round === LADDER_ATTEMPTS) {
      s.winners = highest(s.scores)
      s.player = s.winners[0]
    }
    left = s.scores[s.player]
    turnsLeft = DARTS_PER_ATTEMPT / DARTS_PER_TURN
  }
  for (let t of throws) {
    if (s.winners) {
      break
    }
    s.darts.push(t)
    s.thrown[s.player]++
    let before = left
    left -= t.n * t.m
    let bust = isBust(left, t, 'double')
    if (bust) {
      left = start
    }
    s.earned[s.player] += before - left
    if (left === 0 || bust || s.darts.length === DARTS_PER_TURN) {
      s.last = { bust, player: s.player, total: start - left }
      s.darts = []
      turnsLeft--
      if (left === 0 || turnsLeft === 0) {
        endAttempt(left === 0)
      }
      start = left
    }
  }
  return s.winners ? s : { ...s, attemptLeft: turnsLeft * DARTS_PER_TURN - s.darts.length, left }
}

export const CRICKET_NUMBERS = [20, 19, 18, 17, 16, 15, BULL]
export function replayCricket(
  playerCount: number,
  throws: readonly Dart[],
  cutThroat = false,
  first = 0,
): CricketState {
  let marks = Array.from({ length: playerCount }, (): Record<number, number> =>
    Object.fromEntries(CRICKET_NUMBERS.map((n) => [n, 0])),
  )
  let s: Draft<GameState> = {
    darts: [],
    earned: zeros(playerCount),
    last: null,
    player: first,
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
export function average(earned: number, thrown: number) {
  return thrown === 0 ? '–' : ((earned * DARTS_PER_TURN) / thrown).toFixed(1)
}
export function averageText(s: Pick<GameState, 'thrown' | 'earned'>, i: number) {
  return average(s.earned[i], s.thrown[i])
}

/** The starting score, or undefined when the game isn't counted down. */
export function startScoreOf(g: Game): number | undefined {
  let mode = g.mode ?? '301'
  return Object.entries(START_SCORES).find(([name]) => name === mode)?.[1]
}
/** Whether the game can be played over several legs. */
export function hasLegs(mode: Mode) {
  return mode === 'cricket' || mode in START_SCORES
}

type LegState = GameState & { readonly turns?: readonly Turn[] }
function playLeg(g: Game, throws: readonly Dart[], first: number): LegState {
  let count = g.names.length
  let start = startScoreOf(g)
  if (start === undefined) {
    return replayCricket(count, throws, g.cutThroat, first)
  }
  let s = replayX01(count, throws, { doubleIn: g.doubleIn, out: outOf(g), start }, first)
  return {
    ...s,
    earned: s.scores.map((x) => start - x),
    needsDouble: g.doubleIn === true && s.scores[s.player] === start,
    winners: s.winner === null ? null : [s.winner],
  }
}

function add(a: readonly number[], b: readonly number[]) {
  return a.map((x, i) => x + b[i])
}

// Plays leg after leg with the same list of throws. Every set and every leg in it is started by the
// next player, as in tournaments.
function playMatch(g: Game): GameState {
  let { legs: legsToWin = 1, sets: setsToWin = 1 } = g
  let none = zeros(g.names.length)
  let won = { leg: 0, legs: none, set: 0, sets: none }
  let totals = { earned: none, thrown: none }
  let legs: Leg[] = []
  let last: LastTurn | null = null
  let rest = g.throws
  for (;;) {
    let s = playLeg(g, rest, (won.set + won.leg) % g.names.length)
    let winner = s.winners?.[0] ?? null
    totals = { earned: add(totals.earned, s.earned), thrown: add(totals.thrown, s.thrown) }
    legs.push({ turns: s.turns ?? [], winner })
    let winsSet = false
    if (winner !== null) {
      won.legs = won.legs.with(winner, won.legs[winner] + 1)
      winsSet = won.legs[winner] === legsToWin
      if (winsSet) {
        won.sets = won.sets.with(winner, won.sets[winner] + 1)
      }
    }
    if (winner === null || won.sets[winner] === setsToWin) {
      let { leg, set } = won
      let match = legsToWin * setsToWin > 1 ? { ...won, leg: leg + 1, set: set + 1 } : undefined
      return { ...s, ...totals, last: s.last ?? last, legs, match }
    }
    last = { player: winner, total: 0, won: winsSet ? 'set' : 'leg' }
    if (winsSet) {
      won = { leg: 0, legs: none, set: won.set + 1, sets: won.sets }
    } else {
      won.leg++
    }
    let used = 0
    for (let darts of s.thrown) {
      used += darts
    }
    rest = rest.slice(used)
  }
}

export function stateOf(g: Game): GameState {
  let count = g.names.length
  switch (g.mode) {
    case 'half': {
      return replayHalf(count, g.throws)
    }
    case 'bobs': {
      return replayBobs(count, g.throws)
    }
    case 'clock': {
      return replayClock(count, g.throws)
    }
    case 'ladder': {
      return replayLadder(count, g.throws)
    }
    default: {
      return playMatch(g)
    }
  }
}

/** The average the computer plays at when it is its turn; null when a person throws. */
export function botToMove(g: Game, s: GameState = stateOf(g)): number | null {
  return s.winners ? null : (g.bots?.[s.player] ?? null)
}
