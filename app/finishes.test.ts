import * as assert from 'remix/assert'
import { describe, test } from 'remix/test'
import { DARTS, bestLeave, canFinishNow, finishes } from './finishes.ts'
import { canEnd } from './rules.ts'
import type { Dart } from './rules.ts'

describe('Finish suggestions', () => {
  function show(route: readonly Dart[]) {
    return route.map((d) => ['', '', 'D', 'T'][d.m] + d.n).join(' ')
  }

  test('exist exactly when a finish exists, and always add up', () => {
    assert.equal(DARTS.length, 62)
    let all = DARTS.map((d) => d.n * d.m)
    let doubles = DARTS.filter((d) => d.m === 2).map((d) => d.n * 2)
    let multiples = DARTS.filter((d) => d.m >= 2).map((d) => d.n * d.m)
    let ends = { any: all, double: doubles, master: multiples }
    for (let out of ['any', 'double', 'master'] as const) {
      let before = new Set([0]) // Totals reachable before the last dart
      let possible = new Set()
      for (let darts = 1; darts <= 3; darts++) {
        for (let total of before) {
          for (let last of ends[out]) {
            possible.add(total + last)
          }
        }
        before = new Set([
          ...before,
          ...[...before].flatMap((total) => all.map((value) => total + value)),
        ])
        for (let score = 1; score <= 301; score++) {
          let routes = finishes(score, darts, out)
          let context = `score ${score}, ${darts} darts, out ${out}`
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
            assert.ok(canEnd(route.at(-1)!, out), context)
          }
        }
      }
    }
  })
  test('prefer the usual routes', () => {
    for (let [score, darts, route] of [
      [170, 3, 'T20 T20 D25'],
      [161, 3, 'T20 T17 D25'],
      [130, 3, 'T20 T18 D8'],
      [100, 3, 'T20 D20'],
      [96, 3, 'T20 D18'],
      [80, 3, 'T20 D10'],
      [76, 3, 'T20 D8'],
      [70, 3, 'T18 D8'],
      [64, 3, 'T16 D8'],
      [60, 3, '20 D20'],
      [40, 3, 'D20'],
      [110, 2, 'T20 D25'], // The bull only when there is no third dart for a double
      [50, 1, 'D25'],
    ] as const) {
      assert.equal(show(finishes(score, darts, 'double')[0]), route)
    }
    assert.ok(finishes(110, 3, 'double').map(show).includes('T20 10 D20'))
    assert.equal(show(finishes(40, 3, 'any')[0]), '20 20')
    assert.equal(show(finishes(40, 1, 'any')[0]), 'D20')
    assert.equal(show(finishes(60, 1, 'master')[0]), 'T20')
  })
  test('when no finish is possible, leave a good one', () => {
    let leave = bestLeave(159, 3, 'double')!
    assert.ok([32, 40].includes(leave.left))
    assert.equal(bestLeave(81, 1, 'double')!.left % 2, 0)
    assert.equal(bestLeave(2, 1, 'double'), null) // Every dart but the finish is a bust
    assert.equal(bestLeave(301, 3, 'double'), null) // Too far off to plan
    for (let score = 3; score <= 180; score++) {
      for (let darts of [1, 2, 3]) {
        let found = bestLeave(score, darts, 'double')
        if (found) {
          let total = found.darts.reduce((sum, d) => sum + d.n * d.m, 0)
          assert.equal(total + found.left, score)
          assert.equal(found.darts.length, darts)
          assert.ok(finishes(found.left, 3, 'double').length > 0)
        }
      }
    }
  })
  test('know a dart at a double', () => {
    assert.deepEqual(
      [40, 50, 41, 60, 1].map((score) => canFinishNow(score, 'double')),
      [true, true, false, false, false],
    )
    assert.equal(canFinishNow(60, 'master'), true)
  })
})
