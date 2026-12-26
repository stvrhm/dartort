// Turns games into the words shown on screen and in shared results.
import {
  BULL,
  CRICKET_NUMBERS,
  DOUBLE_TARGETS,
  HITS_TO_CLOSE,
  average,
  averageText,
  hasLegs,
  outOf,
  startScoreOf,
  stateOf,
} from './rules.ts'
import type { Dart, Game, GameState, Mode } from './rules.ts'
import { x01Stats } from './stats.ts'
import { TEXTS, languageOf } from './texts.ts'
import type { Language, Texts } from './texts.ts'

const MULTIPLIER_LETTERS = ['', '', 'D', 'T']

export function dartLabel(t: Dart, texts: Texts) {
  if (t.n === 0) {
    return texts.miss
  }
  if (t.n === BULL) {
    return t.m === 2 ? `${texts.bull} 50` : '25'
  }
  return `${MULTIPLIER_LETTERS[t.m]}${t.n}`
}

/** Whether the game is practice, where a player alone has a result but no win. */
function isPractice(mode: Mode) {
  return mode === 'ladder' || mode === 'bobs' || mode === 'clock'
}

export function resultText(g: Game, s: GameState, texts: Texts) {
  if (!s.winners) {
    return texts.inProgress
  }
  if (g.names.length === 1 && isPractice(g.mode ?? '301')) {
    return `${g.names[0]}: ${scoreText(g, s, 0, texts)}`
  }
  return s.winners.length > 1
    ? texts.tie(s.winners.map((i) => g.names[i]).join(', '))
    : texts.wins(g.names[s.winners[0]])
}

/** The short name of a game, without its options. */
export function modeLabel(mode: Mode, texts: Texts) {
  switch (mode) {
    case 'half': {
      return 'Half-it'
    }
    case 'cricket': {
      return 'Cricket'
    }
    case 'bobs': {
      return texts.modeBobs
    }
    case 'clock': {
      return texts.modeClock
    }
    case 'ladder': {
      return texts.modeLadder
    }
    default: {
      return mode
    }
  }
}

export function modeName(g: Game, texts: Texts) {
  if (g.mode === 'cricket' && g.cutThroat === true) {
    return 'Cut-throat Cricket'
  }
  let parts = [modeLabel(g.mode ?? '301', texts)]
  if (startScoreOf(g) !== undefined) {
    if (g.doubleIn === true) {
      parts.push(texts.doubleIn)
    }
    let out = outOf(g)
    if (out !== 'any') {
      parts.push(out === 'double' ? texts.doubleOut : texts.masterOut)
    }
  }
  return parts.join(', ')
}

/** How many legs and sets win the game; empty for a single leg. */
export function matchName(g: Game, texts: Texts) {
  let { legs = 1, sets = 1 } = g
  return legs * sets > 1 ? texts.firstTo(legs, sets) : ''
}

/** The legs a player has won, and the sets when there are any; empty for a single leg. */
export function wonText(g: Game, s: GameState, i: number, texts: Texts) {
  if (!s.match) {
    return ''
  }
  let legs = texts.legs(s.match.legs[i])
  if ((g.sets ?? 1) === 1) {
    return legs
  }
  // The legs of the last set say nothing once the game is over.
  return s.winners ? texts.sets(s.match.sets[i]) : `${texts.sets(s.match.sets[i])}, ${legs}`
}

/** The browser's own variant of the language, such as British English, so dates look familiar. */
function dateLocale(language: Language) {
  return navigator.languages.find((tag) => languageOf(tag) === language) ?? language
}

/** When the game started; empty for old games that didn't record it. */
export function dateText(g: Game, language: Language) {
  return g.started === undefined
    ? ''
    : new Date(g.started).toLocaleString(dateLocale(language), {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
}

/** What the average counts in this game. */
export function averageUnit(g: Game, texts: Texts) {
  if (g.mode === 'cricket') {
    return texts.averageMarks
  }
  if (g.mode === 'half') {
    return texts.averageOnTarget
  }
  return g.mode === 'bobs' || g.mode === 'clock' ? texts.averageDoubles : texts.averagePoints
}
/** The same in one word, to stand beside the average; empty for points, which need no explaining. */
export function shortUnit(g: Game, texts: Texts) {
  if (g.mode === 'cricket') {
    return texts.averageMarksShort
  }
  return g.mode === 'bobs' || g.mode === 'clock' ? texts.averageDoublesShort : ''
}

/** Whether a player with this many points has yet to hit the double that starts the scoring. */
export function isNotIn(g: Game, earned: number) {
  return g.doubleIn === true && startScoreOf(g) !== undefined && earned === 0
}
/** Points per three darts from sums, for figures `averageOf` doesn't have. */
export function averageFrom(points: number, thrown: number, texts: Texts) {
  return localNumber(average(points, thrown), texts)
}

/** Whether a player has an average: they threw, and are in where that takes a double. */
export function hasAverage(g: Game, s: GameState, i: number) {
  return s.thrown[i] > 0 && !isNotIn(g, s.earned[i])
}
/** A player's average per three darts, with the language's decimal separator; a dash without one. */
export function averageOf(g: Game, s: GameState, i: number, texts: Texts) {
  return hasAverage(g, s, i) ? localNumber(averageText(s, i), texts) : '–'
}
export function localNumber(value: string, texts: Texts) {
  return value.replace('.', texts.decimal)
}

/** How often something worked out; a dash when it was never tried. */
export function percent(part: number, whole: number, language: Language) {
  return whole === 0 ? '–' : (part / whole).toLocaleString(language, { style: 'percent' })
}

/** The parts that have any text, joined. */
export function joinText(parts: readonly string[], separator: string) {
  return parts.filter((part) => part !== '').join(separator)
}

function closedCount(s: GameState, i: number) {
  let marks = s.marks?.[i]
  return marks ? CRICKET_NUMBERS.filter((n) => marks[n] === HITS_TO_CLOSE).length : 0
}

interface Ranked {
  readonly i: number
  readonly rank: number
}

/** Players from best to worst; equal results share a rank. */
export function ranking(g: Game, s: GameState): readonly Ranked[] {
  let lowWins = g.mode === 'cricket' ? g.cutThroat === true : hasLegs(g.mode ?? '301')
  // Negative when player a did better than player b, 0 when they are level.
  function compare(a: number, b: number) {
    let wins = Number(s.winners?.includes(b) ?? false) - Number(s.winners?.includes(a) ?? false)
    if (wins !== 0) {
      return wins
    }
    let sets = s.match ? s.match.sets[b] - s.match.sets[a] : 0
    let legs = s.match ? s.match.legs[b] - s.match.legs[a] : 0
    if (sets !== 0 || legs !== 0) {
      return sets === 0 ? legs : sets
    }
    let points = lowWins ? s.scores[a] - s.scores[b] : s.scores[b] - s.scores[a]
    return points === 0 ? closedCount(s, b) - closedCount(s, a) : points
  }
  let order = [...g.names.keys()].sort(compare)
  return order.map((i) => ({ i, rank: order.findIndex((other) => compare(other, i) === 0) + 1 }))
}

function scoreText(g: Game, s: GameState, i: number, texts: Texts) {
  if (s.marks) {
    return `${texts.sharePoints(s.scores[i])}, ${texts.shareClosed(closedCount(s, i), CRICKET_NUMBERS.length)}`
  }
  if (g.mode === 'clock') {
    return texts.doublesDone(s.scores[i], DOUBLE_TARGETS.length, s.thrown[i])
  }
  if (g.mode === 'ladder') {
    return texts.ladderAt(s.scores[i])
  }
  return startScoreOf(g) === undefined
    ? texts.sharePoints(s.scores[i])
    : texts.shareLeft(s.scores[i])
}

const MEDALS = ['', '🥇', '🥈', '🥉']
/** WhatsApp shows text between stars in bold; stars in a name would break that. */
function bold(text: string) {
  return `*${text.replaceAll('*', '')}*`
}

/** The figures worth telling others, without those that are empty. */
function highlights(g: Game, s: GameState, i: number, texts: Texts) {
  let parts: string[] = []
  if (hasAverage(g, s, i)) {
    parts.push(joinText([texts.average(averageOf(g, s, i, texts)), shortUnit(g, texts)], ' '))
  }
  if (startScoreOf(g) !== undefined) {
    let { bestFinish, bestLeg, full180 } = x01Stats([{ game: g, i }])
    if (full180 > 0) {
      parts.push(`${full180}× 180`)
    }
    if (bestFinish > 0) {
      parts.push(texts.shareFinish(bestFinish))
    }
    if (bestLeg !== null) {
      parts.push(texts.shareLeg(bestLeg))
    }
  }
  return parts
}

function playerText(g: Game, s: GameState, i: number, rank: number, texts: Texts) {
  let over = s.winners !== null
  let place = (over ? MEDALS[rank] : undefined) ?? `${rank}.`
  let score = [wonText(g, s, i, texts)]
  // Who won 301 has nothing left, and the last leg says nothing about a longer game.
  if (!over || (!s.match && !(startScoreOf(g) !== undefined && s.scores[i] === 0))) {
    score.push(scoreText(g, s, i, texts))
  }
  let details = joinText([...score, ...highlights(g, s, i, texts)], ' · ')
  return `${place} ${bold(g.names[i])}${details === '' ? '' : `\n${details}`}`
}

/** A result to send to a chat, laid out for WhatsApp. */
export function shareText(g: Game, language: Language) {
  let texts = TEXTS[language]
  let s = stateOf(g)
  let title = `🎯 ${bold(modeName(g, texts))}`
  let details = joinText([matchName(g, texts), dateText(g, language)], ' · ')
  return [
    details === '' ? title : `${title}\n${details}`,
    `${s.winners ? '🏆' : '⏳'} ${bold(resultText(g, s, texts))}`,
    ...ranking(g, s).map(({ i, rank }) => playerText(g, s, i, rank, texts)),
  ].join('\n\n')
}
