import type { Dart } from '../app/rules.ts'

// T(20, 3) is a treble 20, MISS scores nothing, MISSES is a whole turn of misses.
export function T(n: number, m = 1): Dart {
  return { m, n }
}
export const MISS = T(0)
export const MISSES = [MISS, MISS, MISS]
export const T20 = T(20, 3)
