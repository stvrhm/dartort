import * as assert from 'remix/assert'
import { describe, test } from 'remix/test'
import { BOT_AVERAGES, aimFor, throwAt } from './bot.ts'
import { stateOf } from './rules.ts'
import type { Dart, Game } from './rules.ts'
import { MISSES, T, T20 } from '../test/darts.ts'

/** The same random numbers on every run (mulberry32). */
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function finish(game: Game, average: number, random: () => number) {
  let throws: Dart[] = []
  let played = { ...game, throws }
  for (let darts = 0; darts < 2000; darts++) {
    let s = stateOf(played)
    if (s.winners) {
      return throws.length
    }
    throws.push(throwAt(aimFor(played, s), average, random))
  }
  throw new Error(`${game.mode} never ended`)
}

describe('Computer players', () => {
  test('play 501 double out close to their average', () => {
    let random = seeded(1)
    for (let average of BOT_AVERAGES) {
      let darts = 0
      let legs = 150
      for (let i = 0; i < legs; i++) {
        darts += finish({ doubleOut: true, mode: '501', names: ['x'], throws: [] }, average, random)
      }
      let real = (501 * 3 * legs) / darts
      assert.ok(Math.abs(real - average) < 5, `${average} plays ${real.toFixed(1)}`)
    }
  })
  test('finish every kind of game', () => {
    let random = seeded(2)
    for (let options of [
      { doubleIn: true, masterOut: true, mode: '301' },
      { mode: '701' },
      { legs: 2, mode: 'cricket', sets: 2 },
      { cutThroat: true, mode: 'cricket' },
      { mode: 'half' },
      { mode: 'ladder' },
      { mode: 'bobs' },
      { mode: 'clock' },
    ] as const) {
      assert.ok(finish({ names: ['x', 'y', 'z'], throws: [], ...options }, 60, random) > 0)
    }
  })
  test('aim like a player', () => {
    function aim(options: Partial<Game>, throws: readonly Dart[] = []) {
      return aimFor({ names: ['x', 'y'], throws, ...options })
    }
    assert.deepEqual(aim({ mode: '501' }), T20)
    assert.deepEqual(aim({ doubleIn: true, mode: '501' }), T(20, 2))
    assert.deepEqual(aim({ mode: 'cricket' }, [T20]), T(19, 3))
    assert.deepEqual(aim({ mode: 'cricket' }, [T20, T20, T(1)]), T(20, 3)) // Close what costs points
    assert.deepEqual(aim({ mode: 'half' }), T(15, 3))
    assert.deepEqual(aim({ mode: 'bobs' }, [...MISSES, ...MISSES]), T(2, 2))
  })
  test('a perfect throw hits what it aims at', () => {
    for (let dart of [T20, T(11, 3), T(3, 2), T(6), T(25, 2)]) {
      assert.deepEqual(
        throwAt(dart, 100, () => 0),
        dart,
      )
    }
  })
})
