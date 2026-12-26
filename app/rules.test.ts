import * as assert from 'remix/assert'
import { describe, test } from 'remix/test'
import {
  averageText,
  replayCricket,
  replayHalf,
  replayX01,
  botToMove,
  stateOf,
  type Dart,
  type Game,
  type Mode,
} from './rules.ts'
import { MISS, MISSES, T, T20 } from '../test/darts.ts'

function replay(
  playerCount: number,
  doubleOut: boolean,
  throws: readonly Dart[],
  doubleIn = false,
) {
  let out = doubleOut ? ('double' as const) : ('any' as const)
  return replayX01(playerCount, throws, { doubleIn, out, start: 301 })
}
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

describe('Longer games and master out', () => {
  test('701 and 1001 start higher', () => {
    assert.equal(stateOf({ mode: '701', names: ['Ann'], throws: [] }).scores[0], 701)
    assert.equal(stateOf({ mode: '1001', names: ['Ann'], throws: [T20] }).scores[0], 941)
  })
  test('master out ends on a double or treble, never on a single', () => {
    function end(last: Dart, before: readonly Dart[] = []) {
      let throws = [...to121, ...before, last]
      return stateOf({ masterOut: true, mode: '301', names: ['Ann'], throws })
    }
    assert.deepEqual(end(T(17, 3), [T20, T(10)]).winners, [0])
    assert.deepEqual(end(T(1, 2), [T20, T(19, 3), T(2)]).winners, [0])
    let s = end(T(16), [T20, T(15, 3)])
    assert.equal(s.winners, null)
    assert.equal(s.scores[0], 121)
  })
})

describe('Legs and sets', () => {
  // A leg of 301 for whoever starts it, in two turns, while the others miss.
  function leg(others: number) {
    return [...to121, ...Array(others * 3).fill(MISS), T20, T20, T(1)]
  }
  function play(throws: readonly Dart[], options: Partial<Game> = {}) {
    return stateOf({ legs: 2, mode: '301', names: ['Ann', 'Bo'], throws, ...options })
  }
  test('a won leg starts the next one, thrown first by the next player', () => {
    let s = play(leg(1))
    assert.equal(s.winners, null)
    assert.deepEqual(s.scores, [301, 301])
    assert.equal(s.player, 1)
    assert.deepEqual(s.match, { leg: 2, legs: [1, 0], set: 1, sets: [0, 0] })
    assert.deepEqual(s.last, { player: 0, total: 0, won: 'leg' })
  })
  test('the first to enough legs wins, and averages cover every leg', () => {
    let s = play([...leg(1), ...leg(1), ...leg(1)])
    assert.deepEqual(s.winners, [0])
    assert.deepEqual(s.match?.legs, [2, 1])
    assert.deepEqual(s.thrown, [15, 12])
    assert.equal(averageText(s, 0), '120.4')
  })
  test('sets start with zero legs, and each is started by the next player', () => {
    let s = play([...leg(1), ...leg(1)], { legs: 1, sets: 2 })
    assert.equal(s.winners, null)
    assert.deepEqual(s.match, { leg: 1, legs: [0, 0], set: 3, sets: [1, 1] })
    assert.equal(s.player, 0)
    let two = play([...leg(1), ...leg(1), ...leg(1)], { sets: 2 })
    assert.deepEqual(two.match, { leg: 1, legs: [0, 0], set: 2, sets: [1, 0] })
    assert.equal(two.player, 1)
    assert.equal(two.last?.won, 'set')
  })
  test('Cricket has legs too', () => {
    let closing = [T20, T(19, 3), T(18, 3), T(17, 3), T(16, 3), T(15, 3), T(25, 2), T(25)]
    let throws = [
      ...closing.slice(0, 3),
      ...MISSES,
      ...closing.slice(3, 6),
      ...MISSES,
      ...closing.slice(6),
    ]
    let s = play(throws, { mode: 'cricket' })
    assert.deepEqual(s.match?.legs, [1, 0])
    assert.equal(s.marks?.[0][20], 0)
    assert.equal(s.player, 1)
  })
  test('games saved before legs existed end after one', () => {
    let s = stateOf({ names: ['Ann', 'Bo'], throws: leg(1) })
    assert.deepEqual(s.winners, [0])
    assert.equal(s.match, undefined)
  })
})

describe('Practice', () => {
  function play(mode: Mode, throws: readonly Dart[], names: readonly string[] = ['Ann']) {
    return stateOf({ mode, names, throws })
  }
  test("Bob's 27: hits add the double, three misses take it away", () => {
    let s = play('bobs', [T(1, 2), T(1, 2), T(1)])
    assert.equal(s.scores[0], 31)
    assert.equal(s.target?.aim, 2)
    s = play('bobs', [T(1, 2), T(1, 2), T(1), ...MISSES])
    assert.equal(s.scores[0], 27)
    assert.deepEqual(s.last, { lost: true, player: 0, total: 4 })
  })
  test("Bob's 27: at zero or less a player is out, and the others go on", () => {
    // Misses cost 2, 4, 6, 8 and 10: more than 27 after five rounds.
    assert.equal(play('bobs', Array(12).fill(MISS)).winners, null)
    assert.deepEqual(play('bobs', Array(15).fill(MISS)).winners, [0])
    let rounds = [1, 2, 3, 4, 5].flatMap((n) => MISSES.concat(T(n, 2), MISS, MISS))
    let s = play('bobs', rounds, ['Ann', 'Bo'])
    assert.equal(s.winners, null)
    assert.equal(s.player, 1)
    assert.equal(s.round, 5)
  })
  test("Bob's 27 ends after the bullseye with at most 1437", () => {
    let numbers = [...Array.from({ length: 20 }, (_, i) => i + 1), 25]
    let s = play(
      'bobs',
      numbers.flatMap((n) => [T(n, 2), T(n, 2), T(n, 2)]),
    )
    assert.deepEqual(s.winners, [0])
    assert.equal(s.scores[0], 1437)
  })
  test('doubles in order: a hit moves on at once, and the bullseye ends it', () => {
    let s = play('clock', [T(1, 2), T(2, 2), T(2, 2)])
    assert.equal(s.scores[0], 2)
    assert.equal(s.target?.aim, 3)
    let all = [...Array.from({ length: 20 }, (_, i) => T(i + 1, 2)), T(25), T(25, 2)]
    s = play('clock', all)
    assert.deepEqual(s.winners, [0])
    assert.equal(s.thrown[0], 22)
  })
  test('checkout ladder: a finish goes up, nine darts without one go down', () => {
    let finish121 = [T20, T(15, 3), T(8, 2)]
    let s = play('ladder', finish121)
    assert.equal(s.left, 122)
    assert.equal(s.last?.attempt, 'finished')
    s = play('ladder', [...finish121, ...Array(9).fill(MISS)])
    assert.equal(s.left, 121)
    assert.equal(s.round, 2)
    assert.equal(play('ladder', Array(9).fill(MISS)).left, 121) // Never below the start
  })
  test('checkout ladder: a bust uses up the turn and restores the score', () => {
    let s = play('ladder', [T20, T20])
    assert.equal(s.left, 121)
    assert.equal(s.attemptLeft, 6)
    assert.equal(s.earned[0], 0)
  })
  test('checkout ladder: ten attempts each, highest wins', () => {
    let turns = [T20, T(15, 3), T(8, 2), ...Array(9 * 19).fill(MISS)]
    let s = play('ladder', turns, ['Ann', 'Bo'])
    assert.deepEqual(s.winners, [0, 1]) // Ann's one finish was lost again
    assert.equal(s.left, undefined)
  })
})

describe('Computer players', () => {
  test('move when it is their turn, until the game is over', () => {
    let game: Game = { bots: [null, 60], names: ['Ann', 'Computer 60'], throws: [] }
    assert.equal(botToMove(game), null)
    assert.equal(botToMove({ ...game, throws: MISSES }), 60)
    let won = [...to121, ...MISSES, T20, T20, T(1)]
    assert.equal(botToMove({ ...game, throws: won }), null)
  })
})
