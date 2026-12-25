// Turns games into the words shown on screen and in shared results.
import { BULL, CRICKET_NUMBERS, HITS_TO_CLOSE, averageText, stateOf } from './rules.ts'
import type { Dart, Game, GameState } from './rules.ts'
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

export function resultText(g: Game, s: GameState, texts: Texts) {
  if (!s.winners) {
    return texts.inProgress
  }
  return s.winners.length > 1
    ? texts.tie(s.winners.map((i) => g.names[i]).join(', '))
    : texts.wins(g.names[s.winners[0]])
}

export function modeName(g: Game, texts: Texts) {
  if (g.mode === 'half') {
    return 'Half-it'
  }
  if (g.mode === 'cricket') {
    return g.cutThroat === true ? 'Cut-throat Cricket' : 'Cricket'
  }
  let parts = [g.mode === '501' ? '501' : '301']
  if (g.doubleIn === true) {
    parts.push(texts.doubleIn)
  }
  if (g.doubleOut === true) {
    parts.push(texts.doubleOut)
  }
  return parts.join(', ')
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

/** A player's average per three darts, with the language's decimal separator. */
export function averageOf(s: GameState, i: number, texts: Texts) {
  return localNumber(averageText(s, i), texts)
}
export function localNumber(value: string, texts: Texts) {
  return value.replace('.', texts.decimal)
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
  let lowWins = g.mode === 'cricket' ? g.cutThroat === true : g.mode !== 'half'
  // Negative when player a did better than player b, 0 when they are level.
  function compare(a: number, b: number) {
    let wins = Number(s.winners?.includes(b) ?? false) - Number(s.winners?.includes(a) ?? false)
    if (wins !== 0) {
      return wins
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
  return g.mode === 'half' ? texts.sharePoints(s.scores[i]) : texts.shareLeft(s.scores[i])
}

export function shareText(g: Game, language: Language) {
  let texts = TEXTS[language]
  let s = stateOf(g)
  let lines = ranking(g, s).map(
    ({ i, rank }) =>
      `${rank}. ${g.names[i]}: ${scoreText(g, s, i, texts)}, ${texts.shareAverage(averageOf(s, i, texts))}`,
  )
  return [
    joinText([`Darts ${modeName(g, texts)}`, dateText(g, language)], ', '),
    resultText(g, s, texts),
    '',
    ...lines,
  ].join('\n')
}
