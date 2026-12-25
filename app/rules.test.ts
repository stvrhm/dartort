import * as assert from 'remix/assert'
import { describe, test } from 'remix/test'
import {
  allTimeStats,
  averageText,
  DARTS,
  finishes,
  replay,
  replayCricket,
  replayHalf,
  stateOf,
  type Dart,
  type Game,
  type Mode,
  type StatsFilter,
} from './rules.ts'
import { MISS, MISSES, T, T20 } from '../test/darts.ts'

const to121 = [T20, T20, T20] // 301 - 180

describe('301 and 501', () => {
  test('three darts end the turn', () => {
    let s = replay(2, false, to121)
    assert.deepEqual(s.scores, [121, 301])
    assert.equal(s.player, 1)
  })
  test('ten players take turns', () => {
    assert.equal(replay(10, false, Array(27).fill(MISS)).player, 9)
    assert.equal(replay(10, false, Array(30).fill(MISS)).player, 0)
  })
  test('going below zero is a bust and restores the score', () => {
    let s = replay(1, false, [...to121, T20, T20, T(2)])
    assert.equal(s.scores[0], 121)
    assert.equal(s.last?.bust, true)
  })
  test('reaching zero wins', () => {
    assert.equal(replay(1, false, [...to121, T20, T20, T(1)]).winner, 0)
  })
  test('double out: a single at the end is a bust', () => {
    let s = replay(1, true, [...to121, T20, T(19, 3), T(4)])
    assert.equal(s.winner, null)
    assert.equal(s.scores[0], 121)
  })
  test('double out: leaving 1 is a bust', () => {
    let s = replay(1, true, [...to121, T20, T20])
    assert.equal(s.scores[0], 121)
    assert.equal(s.last?.bust, true)
  })
  test('double out: the bullseye finishes', () => {
    assert.equal(replay(1, true, [...to121, T20, T(11), T(25, 2)]).winner, 0)
  })
  test('double in: nothing counts before a double', () => {
    let s = replay(1, false, [T20, T(20), T(25)], true)
    assert.equal(s.scores[0], 301)
    assert.equal(s.last?.bust, false)
    assert.equal(s.last?.total, 0)
  })
  test('double in: the double and later darts count', () => {
    assert.equal(replay(1, false, [T20, T(20, 2), T20], true).scores[0], 201)
    assert.equal(replay(1, false, [T(25, 2)], true).scores[0], 251)
  })
  test('double in: each player gets in separately', () => {
    assert.deepEqual(
      replay(2, false, [T(5, 2), MISS, MISS, T20, T20, T20, T(1)], true).scores,
      [290, 301],
    )
  })
  test('double in and double out together', () => {
    let to41 = [T(20, 2), T20, T20, T20, T(20), T(20)]
    assert.equal(replay(1, true, [...to41, T(1), T(20, 2)], true).winner, 0)
    let bust = replay(1, true, [...to41, T(1), T(20), T(20)], true)
    assert.equal(bust.winner, null)
    assert.equal(bust.scores[0], 41)
    assert.equal(bust.last?.bust, true)
    assert.equal(replay(1, false, [...to41, T(1), T(20), T(20)], true).winner, 0)
  })
  test('501 starts higher and can be won in nine darts', () => {
    function game(throws: readonly Dart[], options: Partial<Game> = {}) {
      return stateOf({ mode: '501', names: ['Ann'], throws, ...options })
    }
    assert.equal(game([T20]).scores[0], 441)
    let nine = [...Array(7).fill(T20), T(19, 3), T(12, 2)]
    assert.deepEqual(game(nine, { doubleOut: true }).winners, [0])
    assert.equal(game([T20, T(20, 2), T20], { doubleIn: true }).scores[0], 401)
    assert.equal(game([T20], { doubleIn: true }).needsDouble, true)
    assert.equal(game([T(1, 2)], { doubleIn: true }).needsDouble, false)
  })
})

describe('Half-it', () => {
  test('missing the target three times halves the score, rounding up', () => {
    let s = replayHalf(1, MISSES)
    assert.equal(s.scores[0], 20)
    assert.equal(s.last?.halved, true)
    assert.equal(s.round, 1)
    assert.equal(replayHalf(1, Array(9).fill(MISS)).scores[0], 5)
    assert.equal(replayHalf(1, Array(12).fill(MISS)).scores[0], 3)
  })
  test('only hits on the target score', () => {
    let s = replayHalf(2, [T(15, 3), MISS, T(20)])
    assert.deepEqual(s.scores, [85, 40])
    assert.equal(s.player, 1)
    assert.equal(s.round, 0)
  })
  test('the bullseye counts as a double', () => {
    assert.equal(replayHalf(1, [...MISSES, ...MISSES, T(25, 2), T(5), T(3, 2)]).scores[0], 66)
  })
  test('all nine targets, in order', () => {
    let hits = [T(15), T(16), T(4, 2), T(17), T(18), T(9, 3), T(19), T(20), T(25)]
    let s = replayHalf(
      1,
      hits.flatMap((hit) => [hit, MISS, MISS]),
    )
    assert.equal(s.scores[0], 40 + 15 + 16 + 8 + 17 + 18 + 27 + 19 + 20 + 25)
    assert.deepEqual(s.winners, [0])
  })
  test('highest score wins and equal scores tie', () => {
    assert.deepEqual(replayHalf(2, Array(54).fill(MISS)).winners, [0, 1])
    let s = replayHalf(2, [...Array(53).fill(MISS), T(25)])
    assert.deepEqual(s.winners, [1])
    assert.equal(s.player, 1)
  })
})

describe('Cricket', () => {
  let closing = [T20, T(19, 3), T(18, 3), T(17, 3), T(16, 3), T(15, 3), T(25, 2), T(25)]
  // Player 1 closes everything over three turns while player 2 throws `reply`, then misses.
  function closeOut(reply: readonly Dart[]) {
    return [
      ...closing.slice(0, 3),
      ...reply,
      ...closing.slice(3, 6),
      ...MISSES,
      ...closing.slice(6),
    ]
  }
  let lead15 = [T(15, 3), T(15), MISS]

  test('extra marks on a closed number score', () => {
    let s = replayCricket(2, [T20, T(20, 2), T(5)])
    assert.deepEqual(s.scores, [40, 0])
    assert.equal(s.marks[0][20], 3)
    assert.deepEqual(s.last, { hits: 5, player: 0, total: 40 })
  })
  test('one dart can close a number and score', () => {
    assert.equal(replayCricket(2, [T(20, 2), T20, MISS]).scores[0], 40)
    assert.equal(replayCricket(2, [T(25, 2), T(25, 2), MISS]).scores[0], 25)
  })
  test('a number everyone closed no longer scores', () => {
    assert.deepEqual(replayCricket(2, [T20, MISS, MISS, T20, T20, MISS, T20]).scores, [0, 0])
  })
  test('a number still scores while any opponent has it open', () => {
    assert.deepEqual(replayCricket(3, [T20, MISS, MISS, T20, T(20), MISS]).scores, [0, 20, 0])
  })
  test('closing everything wins, alone or level on points', () => {
    let solo = replayCricket(1, closing)
    assert.deepEqual(solo.winners, [0])
    assert.equal(solo.scores[0], 0)
    assert.deepEqual(replayCricket(2, closeOut(MISSES)).winners, [0])
  })
  test('closing everything is not enough when behind on points', () => {
    assert.equal(replayCricket(2, closeOut(lead15)).winners, null)
    let s = replayCricket(2, [...closeOut(lead15), T(20)])
    assert.deepEqual(s.winners, [0])
    assert.deepEqual(s.scores, [20, 15])
  })

  test('cut-throat: points go to every opponent who has the number open', () => {
    let s = replayCricket(3, [T20, T(20), MISS], true)
    assert.deepEqual(s.scores, [0, 20, 20])
    assert.deepEqual(s.last, { hits: 4, player: 0, total: 40 })
    assert.deepEqual(replayCricket(3, [T20, MISS, MISS, T20, T(20), MISS], true).scores, [0, 0, 20])
  })
  test('cut-throat: lowest score wins', () => {
    assert.deepEqual(replayCricket(2, closeOut(MISSES), true).winners, [0])
    let behind = replayCricket(2, closeOut(lead15), true)
    assert.equal(behind.winners, null)
    assert.deepEqual(behind.scores, [15, 0])
    let s = replayCricket(2, [...closeOut(lead15), T(20)], true)
    assert.deepEqual(s.winners, [0])
    assert.deepEqual(s.scores, [15, 20])
  })
  test("cut-throat: another player's dart can decide the win", () => {
    let throws = [
      ...closing.slice(0, 3),
      ...lead15,
      T(17, 3),
      MISS,
      MISS,
      ...closing.slice(3, 6),
      ...MISSES,
      ...MISSES,
      ...closing.slice(6),
      MISS,
      ...MISSES,
    ]
    let before = replayCricket(3, throws, true)
    assert.equal(before.winners, null)
    assert.deepEqual(before.scores, [15, 0, 15])
    let s = replayCricket(3, [...throws, T(17)], true)
    assert.deepEqual(s.winners, [0])
    assert.equal(s.player, 0)
    assert.deepEqual(s.scores, [15, 17, 15])
  })
})

describe('Averages', () => {
  function averages(
    mode: Mode,
    playerCount: number,
    throws: readonly Dart[],
    options: Partial<Game> = {},
  ) {
    let s = stateOf({ mode, names: Array(playerCount).fill('x'), throws, ...options })
    return s.scores.map((_, i) => averageText(s, i))
  }
  test('points per three darts, also mid-turn', () => {
    assert.deepEqual(averages('301', 2, []), ['–', '–'])
    assert.deepEqual(averages('301', 2, [T20, T(20)]), ['120.0', '–'])
    assert.deepEqual(averages('501', 1, [...Array(7).fill(T20), T(19, 3), T(12, 2)]), ['167.0'])
  })
  test('busted darts and darts before a double in earn nothing', () => {
    assert.deepEqual(averages('301', 1, [T20, T20, T20, T20, T20, T(20)]), ['90.0'])
    assert.deepEqual(averages('301', 1, [T20, T(20, 2), T20], { doubleIn: true }), ['100.0'])
  })
  test('halving does not change the Half-it average', () => {
    assert.deepEqual(averages('half', 1, [T(15, 3), MISS, T(20), ...MISSES]), ['22.5'])
  })
  test('Cricket counts marks', () => {
    assert.deepEqual(averages('cricket', 2, [T20, T(20, 2), T(5), T20, T20, MISS]), ['5.0', '3.0'])
    assert.deepEqual(averages('cricket', 2, [T20, T(20, 2), T(5)], { cutThroat: true }), [
      '5.0',
      '–',
    ])
  })
})

describe('Finish suggestions', () => {
  function show(route: readonly Dart[]) {
    return route.map((d) => ['', '', 'D', 'T'][d.m] + d.n).join(' ')
  }

  test('exist exactly when a finish exists, and always add up', () => {
    assert.equal(DARTS.length, 62)
    let all = DARTS.map((d) => d.n * d.m)
    let doubles = DARTS.filter((d) => d.m === 2).map((d) => d.n * 2)
    for (let doubleOut of [false, true]) {
      let before = new Set([0]) // Totals reachable before the last dart
      let possible = new Set()
      for (let darts = 1; darts <= 3; darts++) {
        for (let total of before) {
          for (let last of doubleOut ? doubles : all) {
            possible.add(total + last)
          }
        }
        before = new Set([
          ...before,
          ...[...before].flatMap((total) => all.map((value) => total + value)),
        ])
        for (let score = 1; score <= 301; score++) {
          let routes = finishes(score, darts, doubleOut)
          let context = `score ${score}, ${darts} darts, double out ${doubleOut}`
          assert.equal(routes.length > 0, possible.has(score), context)
          assert.equal(
            new Set(routes.map((r) => show(r).split(' ').sort().join())).size,
            routes.length,
            context,
          )
          for (let route of routes) {
            assert.ok(route.length <= darts, context)
            assert.equal(
              route.reduce((sum, d) => sum + d.n * d.m, 0),
              score,
              context,
            )
            if (doubleOut) {
              assert.equal(route.at(-1)!.m, 2, context)
            }
          }
        }
      }
    }
  })
  test('prefer the usual routes', () => {
    function best(...args: Parameters<typeof finishes>) {
      return show(finishes(...args)[0])
    }
    assert.equal(best(170, 3, true), 'T20 T20 D25')
    assert.equal(best(100, 3, true), 'T20 D20')
    assert.equal(best(60, 3, true), '20 D20')
    assert.equal(best(40, 3, true), 'D20')
    assert.equal(best(40, 3, false), '20 20')
    assert.equal(best(40, 1, false), 'D20')
  })
})

describe('All-time leaderboard', () => {
  function win301(names: readonly string[], extra: Partial<Game> = {}): Game {
    return {
      mode: '301',
      names,
      throws: [...to121, ...MISSES, T20, T20, T(1)],
      ...extra,
    }
  }
  function half(names: readonly string[], last: Dart): Game {
    return {
      mode: 'half',
      names,
      throws: [...Array(names.length * 27 - 1).fill(MISS), last],
    }
  }
  let cricket: Game = {
    mode: 'cricket',
    names: ['Anna', 'Bo'],
    throws: [
      T20,
      T(19, 3),
      T(18, 3),
      ...MISSES,
      T(17, 3),
      T(16, 3),
      T(15, 3),
      ...MISSES,
      T(25, 2),
      T(25),
    ],
  }
  function rows(games: readonly Game[], mode: StatsFilter = 'all') {
    return allTimeStats(games, mode).map((p) => [p.rank, p.name, p.wins, p.played].join())
  }

  test('counts wins and games', () => {
    assert.deepEqual(rows([win301(['Anna', 'Bo'])]), ['1,Anna,1,1', '2,Bo,0,1'])
  })
  test('ignores case in names, and equal records share a rank', () => {
    let games = [win301(['Anna', 'Bo']), win301(['Bo', 'ANNA'])]
    assert.deepEqual(rows(games), ['1,ANNA,1,2', '1,Bo,1,2'])
    assert.deepEqual(
      allTimeStats(games, 'x01').map((p) => p.average),
      ['100.3', '100.3'],
    )
  })
  test('ignores solo and unfinished games', () => {
    assert.deepEqual(
      rows([win301(['Anna']), { mode: '301', names: ['Anna', 'Bo'], throws: [T20] }]),
      [],
    )
  })
  test('a tie is a win for everyone tied', () => {
    assert.deepEqual(rows([half(['Anna', 'Bo'], MISS)]), ['1,Anna,1,1', '1,Bo,1,1'])
  })
  test('a name used twice in one game counts once', () => {
    assert.deepEqual(rows([win301(['Anna', 'Anna'])]), ['1,Anna,1,1'])
  })
  test('filters by game; the oldest saves have no mode and are 301', () => {
    let games = [
      win301(['Anna', 'Bo']),
      half(['Anna', 'Bo'], T(25)),
      cricket,
      win301(['Cy', 'Bo'], { mode: undefined }),
    ]
    assert.deepEqual(rows(games), ['1,Anna,2,3', '2,Cy,1,1', '3,Bo,1,4'])
    assert.equal(rows(games, 'x01').length, 3)
    assert.deepEqual(rows(games, 'half'), ['1,Bo,1,1', '2,Anna,0,1'])
    assert.deepEqual(
      allTimeStats(games, 'cricket').map((p) => p.average),
      ['7.9', '0.0'],
    )
  })
})
