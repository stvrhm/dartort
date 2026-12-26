// What finished games say about the players: the leaderboard and everyone's statistics.
import { canFinishNow } from './finishes.ts'
import { DARTS_PER_TURN, average, outOf, startScoreOf, stateOf } from './rules.ts'
import type { Game, GameState, Mode } from './rules.ts'

/** 'all', or a variant as `variantOf` names it. */
export type StatsFilter = string
export interface PlayerStats {
  readonly name: string
  readonly wins: number
  readonly played: number
  readonly thrown: number
  readonly earned: number
  readonly rank: number
  readonly average: string
}
type Writable<T> = { -readonly [K in keyof T]: T[K] }

/** Games with the same key have the same rules, so their averages can be compared. */
export function variantOf(g: Game): string {
  let mode = g.mode ?? '301'
  if (mode === 'cricket') {
    return g.cutThroat === true ? 'cut-throat' : mode
  }
  if (startScoreOf(g) === undefined) {
    return mode
  }
  return `${mode} ${g.doubleIn === true ? 'double' : 'any'}-${outOf(g)}`
}
const MODE_ORDER: readonly Mode[] = [
  '301',
  '501',
  '701',
  '1001',
  'cricket',
  'half',
  'ladder',
  'bobs',
  'clock',
]
/** One game of every variant, in the order of the setup. */
export function variants(games: readonly Game[]): readonly Game[] {
  let samples = new Map(games.map((g) => [variantOf(g), g]))
  return [...samples.values()].sort((a, b) => {
    let byMode = MODE_ORDER.indexOf(a.mode ?? '301') - MODE_ORDER.indexOf(b.mode ?? '301')
    return byMode === 0 ? variantOf(a).localeCompare(variantOf(b)) : byMode
  })
}

export function playerKey(name: string) {
  return name.trim().toLowerCase()
}
function isBot(g: Game, i: number) {
  return typeof g.bots?.[i] === 'number'
}
/** Whether a game can count in the leaderboard: at least two people played it. */
export function isContest(g: Game) {
  return g.names.filter((_, i) => !isBot(g, i)).length >= 2
}

type Tally = Writable<Omit<PlayerStats, 'average' | 'rank'>>

// Adds one finished game to the players' totals.
function countGame(players: Map<string, Tally>, g: Game, s: GameState, winners: readonly number[]) {
  let played = new Set<Tally>()
  let won = new Set<Tally>() // A name used twice in one game still counts once
  for (let [i, name] of g.names.entries()) {
    if (isBot(g, i)) {
      continue
    }
    let key = playerKey(name)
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

// Wins and averages per player over finished games with at least two people.
// Names match regardless of case.
export function allTimeStats(games: readonly Game[], filter: StatsFilter): readonly PlayerStats[] {
  let players = new Map<string, Tally>()
  for (let g of games) {
    if (isContest(g) && (filter === 'all' || filter === variantOf(g))) {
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

/** What 301 and its longer versions are judged by. */
export interface X01Stats {
  readonly points: number
  readonly thrown: number
  /** The first nine darts of every leg. */
  readonly firstPoints: number
  readonly firstThrown: number
  /** Darts thrown when one dart could finish, and how many did. */
  readonly chances: number
  readonly finished: number
  /** The most points finished in one turn; 0 without a finish. */
  readonly bestFinish: number
  /** The fewest darts for a leg won; null without one. */
  readonly bestLeg: number | null
  readonly from100: number
  readonly from140: number
  readonly full180: number
}
const FIRST_TURNS = 3
const HUNDRED = 100
const HUNDRED_FORTY = 140
const HIGHEST_TURN = 180

function countTurnScore(stats: Writable<X01Stats>, total: number) {
  if (total === HIGHEST_TURN) {
    stats.full180++
  } else if (total >= HUNDRED_FORTY) {
    stats.from140++
  } else if (total >= HUNDRED) {
    stats.from100++
  }
}

/** One player's figures over games of 301 and its longer versions. */
export function x01Stats(played: readonly { readonly game: Game; readonly i: number }[]): X01Stats {
  let stats: Writable<X01Stats> = {
    bestFinish: 0,
    bestLeg: null,
    chances: 0,
    finished: 0,
    firstPoints: 0,
    firstThrown: 0,
    from100: 0,
    from140: 0,
    full180: 0,
    points: 0,
    thrown: 0,
  }
  for (let { game, i } of played) {
    let out = outOf(game)
    for (let leg of stateOf(game).legs ?? []) {
      let turns = leg.turns.filter((turn) => turn.player === i)
      let darts = 0
      for (let [index, turn] of turns.entries()) {
        darts += turn.darts.length
        stats.points += turn.total
        countTurnScore(stats, turn.total)
        if (index < FIRST_TURNS) {
          stats.firstPoints += turn.total
          stats.firstThrown += turn.darts.length
        }
        let left = turn.before
        for (let dart of turn.darts) {
          if (canFinishNow(left, out)) {
            stats.chances++
          }
          left -= dart.n * dart.m
        }
      }
      stats.thrown += darts
      if (leg.winner === i) {
        stats.finished++
        stats.bestFinish = Math.max(stats.bestFinish, turns.at(-1)?.total ?? 0)
        stats.bestLeg = Math.min(stats.bestLeg ?? Infinity, darts)
      }
    }
  }
  return stats
}

/** Everyone who finished a game, in the order of their latest one. Playing alone counts too. */
export function finishedPlayers(games: readonly Game[]): readonly string[] {
  let names = new Map<string, string>()
  for (let g of games.toReversed()) {
    for (let [i, name] of g.names.entries()) {
      if (!isBot(g, i) && !names.has(playerKey(name))) {
        names.set(playerKey(name), name)
      }
    }
  }
  return [...names.values()]
}

export interface PlayerResult {
  readonly game: Game
  readonly i: number
  /** The figure to compare: the average, or in games without one the score or darts needed. */
  readonly value: number
  readonly won: boolean
}
/** A player's finished games of one variant, oldest first, without those that have no result. */
export function resultsOf(
  games: readonly Game[],
  name: string,
  variant: StatsFilter,
): readonly PlayerResult[] {
  return games.flatMap((game) => {
    let s = stateOf(game)
    if (variantOf(game) !== variant || !s.winners) {
      return []
    }
    let { winners } = s
    return game.names.flatMap((other, i) => {
      if (playerKey(other) !== playerKey(name) || isBot(game, i)) {
        return []
      }
      let value = valueOf(game, s, i)
      return value === null ? [] : [{ game, i, value, won: winners.includes(i) }]
    })
  })
}
function valueOf(g: Game, s: GameState, i: number): number | null {
  if (g.mode === 'clock') {
    return s.winners?.includes(i) === true ? s.thrown[i] : null // Others never got to the end
  }
  if (s.legs) {
    return s.thrown[i] === 0 ? null : (s.earned[i] * DARTS_PER_TURN) / s.thrown[i]
  }
  return s.scores[i]
}
