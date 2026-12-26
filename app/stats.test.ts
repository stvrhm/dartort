import * as assert from 'remix/assert'
import { describe, test } from 'remix/test'
import type { Dart, Game } from './rules.ts'
import {
  allTimeStats,
  finishedPlayers,
  resultsOf,
  variantOf,
  variants,
  x01Stats,
  type StatsFilter,
} from './stats.ts'
import { MISS, MISSES, T, T20 } from '../test/darts.ts'

const to121 = [T20, T20, T20] // 301 - 180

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
      allTimeStats(games, '301 any-any').map((p) => p.average),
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
    assert.equal(rows(games, '301 any-any').length, 3)
    assert.deepEqual(rows(games, 'half'), ['1,Bo,1,1', '2,Anna,0,1'])
    assert.deepEqual(
      allTimeStats(games, 'cricket').map((p) => p.average),
      ['7.9', '0.0'],
    )
  })
  test('games with other rules are listed apart', () => {
    let games = [
      win301(['Anna', 'Bo']),
      win301(['Anna', 'Bo'], { doubleIn: false, doubleOut: false }), // Newer saves say so
      win301(['Anna', 'Bo'], { mode: '501' }),
      win301(['Anna', 'Bo'], { doubleOut: true }),
      win301(['Anna', 'Bo'], { masterOut: true }),
      cricket,
      { ...cricket, cutThroat: true },
    ]
    assert.deepEqual(
      variants(games).map(variantOf),
      [
        '301 any-any',
        '301 any-double',
        '301 any-master',
        '501 any-any',
        'cricket',
        'cut-throat',
      ].toSorted((a, b) => a.slice(0, 1).localeCompare(b.slice(0, 1))),
    )
    assert.deepEqual(rows(games, '301 any-any'), ['1,Anna,2,2', '2,Bo,0,2'])
  })
  test('games against the computer do not count, and it is never listed', () => {
    let bots = [null, 50]
    assert.deepEqual(rows([win301(['Anna', 'Computer 50'], { bots })]), [])
    let three = win301(['Anna', 'Computer 50', 'Bo'], {
      bots: [null, 50, null],
      throws: [...to121, ...MISSES, ...MISSES, T20, T20, T(1)],
    })
    assert.deepEqual(rows([three]), ['1,Anna,1,1', '2,Bo,0,1'])
  })
})

describe('Statistics', () => {
  let game: Game = {
    doubleOut: true,
    legs: 2,
    mode: '301',
    names: ['Ann', 'Bo'],
    throws: [
      ...to121, // 180
      T20,
      T20,
      T(20), // Bo: 140
      T20,
      T(15, 3),
      T(8, 1), // 113, leaves 8; the last dart was at a double
      ...MISSES,
      T(8),
      T(4, 2), // Bust on the first dart, which was at a double
    ],
  }
  test('count turns, first nine and darts at a double', () => {
    // After the bust it is Bo's turn, so the second dart above was Bo's.
    let ann = x01Stats([{ game, i: 0 }])
    assert.equal(ann.full180, 1)
    assert.equal(ann.from100, 1)
    assert.equal(ann.thrown, 7)
    assert.equal(ann.firstPoints, 293)
    assert.equal(ann.firstThrown, 7)
    assert.equal(ann.chances, 2) // At 16 and at 8
    assert.equal(ann.finished, 0)
    assert.equal(x01Stats([{ game, i: 1 }]).from140, 1)
  })
  test('best finish and best leg come from legs won', () => {
    let nine = [...Array(7).fill(T20), T(19, 3), T(12, 2)]
    let solo: Game = { doubleOut: true, mode: '501', names: ['Ann'], throws: nine }
    let stats = x01Stats([{ game: solo, i: 0 }])
    assert.equal(stats.bestFinish, 141)
    assert.equal(stats.bestLeg, 9)
    assert.equal(stats.chances, 1)
    assert.equal(stats.finished, 1)
    assert.equal(stats.full180, 2)
    assert.equal(stats.firstPoints, 501)
  })
  test('solo games and games against the computer count, unfinished ones do not', () => {
    let won = [T20, T20, T20, T20, T20, T(1)]
    let games: Game[] = [
      { mode: '301', names: ['Ann'], throws: won },
      { mode: '301', names: ['ann'], throws: [T20] },
      {
        bots: [null, 50],
        mode: '301',
        names: ['Ann', 'Computer 50'],
        throws: [...to121, ...MISSES, T20, T20, T(1)],
      },
      { mode: 'half', names: ['Ann'], throws: Array(27).fill(MISS) },
    ]
    let values = resultsOf(games, 'ANN', '301 any-any').map(({ value }) => value)
    assert.deepEqual(values, [150.5, 150.5])
    assert.deepEqual(finishedPlayers(games), ['Ann'])
    assert.equal(resultsOf(games, 'Ann', 'half').length, 1)
  })
})
