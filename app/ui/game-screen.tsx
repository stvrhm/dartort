import { on } from 'remix/component'
import type { Handle } from 'remix/component'

import { bestLeave, finishes } from '../finishes.ts'
import { averageUnit, dartLabel, matchName, ranking, resultText, wonText } from '../format.ts'
import {
  BULL,
  DARTS_PER_TURN,
  DOUBLE_TARGETS,
  HALF_TARGETS,
  HITS_TO_CLOSE,
  LADDER_ATTEMPTS,
  botToMove,
  outOf,
  startScoreOf,
  stateOf,
} from '../rules.ts'
import type { CricketState, Dart, Game, GameState } from '../rules.ts'
import type { Entry, Store } from '../store.ts'
import type { Texts } from '../texts.ts'
import { Average } from './average.tsx'
import { Board } from './board.tsx'
import { CricketPad } from './cricket-pad.tsx'
import { MarksTable, Tally, needText } from './cricket.tsx'
import type { ListedPlayer } from './cricket.tsx'
import { cluster, flow, repel } from './cube/compositions.ts'
import { goTo } from './header.tsx'
import { MatchStats } from './match-stats.tsx'
import { Pad, isPhone } from './pad.tsx'
import { canKeepAwake } from '../wake-lock.ts'

/** Time to read each of the computer's darts. */
const BOT_DELAY_MS = 900

interface GameProps {
  readonly store: Store
  readonly game: Game
  readonly share: (game: Game) => Promise<void>
}
interface StateProps {
  readonly game: Game
  readonly s: GameState
  readonly texts: Texts
}
interface NowProps extends StateProps {
  /** Darts are entered on the number pad, not the board. */
  readonly usesPad: boolean
}

function isCricket(s: GameState): s is CricketState {
  return s.marks !== undefined
}

// Whether a dart counts right now; in Cricket, numbers everyone has closed don't.
function countsNow(s: GameState, t: Dart) {
  if (s.target) {
    return s.target.hit(t)
  }
  if (s.needsDouble === true) {
    return t.m === 2
  }
  return !s.marks || s.winners !== null || s.marks.some((marks) => marks[t.n] < HITS_TO_CLOSE)
}

function listPlayers({ game, s, texts }: StateProps, byRank: boolean): readonly ListedPlayer[] {
  let winners = s.winners ?? [s.player]
  if (byRank) {
    return ranking(game, s).map(({ i, rank }) => ({
      active: winners.includes(i),
      i,
      name: `${rank}. ${game.names[i]}`,
      won: wonText(game, s, i, texts),
    }))
  }
  return game.names.map((name, i) => ({
    active: winners.includes(i),
    i,
    name,
    won: wonText(game, s, i, texts),
  }))
}

function lastTurnText(game: Game, s: GameState, texts: Texts) {
  let { attempt, bust, halved, hits = 0, lost, total } = s.last ?? { total: 0 }
  if (attempt !== undefined) {
    return attempt === 'finished' ? texts.attemptFinished(total) : texts.attemptFailed(total)
  }
  if (bust === true) {
    return texts.bust
  }
  if (halved === true) {
    return texts.halved
  }
  if (lost === true) {
    return texts.lostPoints(total)
  }
  if (game.mode === 'clock') {
    return texts.doublesHit(hits)
  }
  if (s.marks) {
    return game.cutThroat === true
      ? texts.marksScoredCutThroat(hits, total)
      : texts.marksScored(hits, total)
  }
  return texts.scored(total)
}

function firstHint({ s, texts, usesPad }: NowProps) {
  if (!usesPad) {
    return texts.firstHint
  }
  return isCricket(s) ? texts.firstHintCricketPad : texts.firstHintPad
}

function messageText(props: NowProps) {
  let { game, s, texts } = props
  if (s.winners) {
    return texts.gameOver
  }
  if (!s.last) {
    return botToMove(game, s) === null ? firstHint(props) : texts.botThrows
  }
  let name = game.names[s.last.player]
  if (s.last.won !== undefined) {
    return `${name} ${s.last.won === 'set' ? texts.setWon : texts.legWon}`
  }
  return `${name}: ${lastTurnText(game, s, texts)}`
}

function aimText({ aim, onlyDouble }: NonNullable<GameState['target']>, texts: Texts) {
  if (onlyDouble === true) {
    return dartLabel({ m: 2, n: Number(aim) }, texts)
  }
  if (aim === 'double') {
    return texts.targetDouble
  }
  if (aim === 'treble') {
    return texts.targetTreble
  }
  return aim === BULL ? texts.bull : String(aim)
}

function targetText(game: Game, s: GameState, texts: Texts) {
  if (s.round !== undefined && s.attemptLeft !== undefined) {
    return texts.ladderRound(s.round + 1, LADDER_ATTEMPTS, s.scores[s.player], s.attemptLeft)
  }
  if (s.round !== undefined && s.target) {
    let { length } = game.mode === 'half' ? HALF_TARGETS : DOUBLE_TARGETS
    return texts.round(s.round + 1, length, aimText(s.target, texts))
  }
  return s.needsDouble === true ? texts.hitDouble : ''
}

/** What wins the game, and which leg this is; empty for a single leg. */
function matchText(game: Game, s: GameState, texts: Texts) {
  if (!s.match) {
    return ''
  }
  let name = matchName(game, texts)
  let set = (game.sets ?? 1) > 1 ? s.match.set : null
  return s.winners ? name : `${name} · ${texts.legNow(s.match.leg, set)}`
}

/** Whose turn it is, their score and darts, and what to aim for. */
function Now(handle: Handle<NowProps>) {
  return () => {
    let { game, s, texts, usesPad } = handle.props
    let cutThroat = game.cutThroat === true
    let target = targetText(game, s, texts)
    let match = matchText(game, s, texts)
    let countsDown = startScoreOf(game) !== undefined || game.mode === 'ladder'
    return (
      <section id="now" mix={flow('var(--spacing-xs)')}>
        {match !== '' && (
          <p id="match" class="hint">
            {match}
          </p>
        )}
        <div mix={repel('var(--spacing-s)')}>
          <div id="nowName">{s.winners ? resultText(game, s, texts) : game.names[s.player]}</div>
          <div id="nowScore">{s.left ?? s.scores[s.player]}</div>
        </div>
        {target !== '' && <p id="target">{target}</p>}
        <div id="darts">
          {Array.from({ length: DARTS_PER_TURN }, (_, i) => (
            <span key={i}>{i < s.darts.length ? dartLabel(s.darts[i], texts) : '–'}</span>
          ))}
        </div>
        {/* The Cricket pad shows the same marks. */}
        {isCricket(s) && !usesPad && <Tally s={s} cutThroat={cutThroat} texts={texts} />}
        {isCricket(s) && <p id="need">{needText(s, cutThroat, texts)}</p>}
        {countsDown && <Finishes game={game} s={s} texts={texts} />}
        <p id="msg" aria-live="polite">
          {messageText(handle.props)}
        </p>
      </section>
    )
  }
}

/** The ways to finish this turn, or else what to leave for the next one. */
function suggestions(game: Game, s: GameState, texts: Texts) {
  if (s.winners || s.needsDouble === true) {
    return { routes: [], title: '' }
  }
  let score = s.left ?? s.scores[s.player]
  let dartsLeft = DARTS_PER_TURN - s.darts.length
  let out = game.mode === 'ladder' ? 'double' : outOf(game)
  let routes = finishes(score, dartsLeft, out)
  if (routes.length > 0) {
    return { routes, title: texts.toFinish }
  }
  // An attempt's last turn has no next one to prepare.
  let leave = s.attemptLeft === dartsLeft ? null : bestLeave(score, dartsLeft, out)
  return leave
    ? { routes: [leave.darts], title: texts.toLeave(leave.left) }
    : { routes: [], title: '' }
}

/** Ways to finish this turn. Always takes up its space, so the board doesn't move. */
function Finishes(handle: Handle<StateProps>) {
  return () => {
    let { game, s, texts } = handle.props
    let { routes, title } = suggestions(game, s, texts)
    return (
      <div
        id="finish"
        role="group"
        aria-label={texts.waysToFinish}
        mix={cluster('var(--spacing-2xs)')}
      >
        {routes.length > 0 && <span>{title}</span>}
        {routes.map((route) => {
          let text = route.map((dart) => dartLabel(dart, texts)).join(' → ')
          return (
            <span key={text} class="route">
              {text}
            </span>
          )
        })}
      </div>
    )
  }
}

/** Everyone's scores, and the buttons for the whole game. */
function Side(handle: Handle<GameProps & StateProps>) {
  function restart() {
    let { game, s, store, texts } = handle.props
    let losesScores = game.throws.length > 0 && !s.winners
    if (!losesScores || confirm(texts.restartConfirm)) {
      store.restart()
    }
  }
  /** The address changes first, so closing the game never shows another page in between. */
  function showAllGames() {
    goTo('saved')
    handle.props.store.close()
  }

  return () => {
    let { game, s, store, share, texts } = handle.props
    let over = s.winners !== null
    let byRank = over || store.showRanking
    let players = listPlayers({ game, s, texts }, byRank)
    return (
      <section id="side" mix={flow('var(--spacing-s)')}>
        <div class="listTop" mix={repel('var(--spacing-s)')}>
          <h2 id="listTitle">{byRank ? texts.leaderboard : texts.throwingOrder}</h2>
          <button
            type="button"
            id="listToggle"
            hidden={over}
            mix={on('click', () => store.toggleRanking())}
          >
            {store.showRanking ? texts.showOrder : texts.showLeaderboard}
          </button>
        </div>
        {isCricket(s) ? (
          <MarksTable game={game} s={s} players={players} texts={texts} />
        ) : (
          <ol id="scores" role="list">
            {players.map(({ i, name, won, active }) => (
              <li key={i} class={active ? 'active' : ''} aria-current={active ? 'true' : undefined}>
                <span class="name">
                  {name}
                  {won !== '' && <span class="won">{won}</span>}
                </span>
                <span class="score">{s.scores[i]}</span>
                <Average game={game} s={s} i={i} texts={texts} />
              </li>
            ))}
          </ol>
        )}
        <p id="avgNote" class="hint">
          {texts.averageNote(averageUnit(game, texts))}
        </p>
        {over && startScoreOf(game) !== undefined && (
          <MatchStats game={game} language={store.language} texts={texts} />
        )}
        <div mix={cluster('var(--spacing-xs)')}>
          <button type="button" id="share" mix={on('click', () => share(game))}>
            {texts.share}
          </button>
          <button type="button" id="rematch" mix={on('click', restart)}>
            {over ? texts.playAgain : texts.restart}
          </button>
          <button type="button" id="newGame" mix={on('click', showAllGames)}>
            {texts.allGames}
          </button>
          <button type="button" id="sound" mix={on('click', () => store.toggleSound())}>
            {store.muted ? texts.soundOff : texts.soundOn}
          </button>
          {canKeepAwake() && (
            <button type="button" id="keepAwake" mix={on('click', () => store.toggleKeepAwake())}>
              {store.keepAwake ? texts.screenOn : texts.screenOff}
            </button>
          )}
        </div>
      </section>
    )
  }
}

export function GameScreen(handle: Handle<GameProps>) {
  let { store, share } = handle.props
  // Asked once, so turning or resizing the screen never swaps them in the middle of a turn.
  let usual: Entry = isPhone() ? 'pad' : 'board'

  return () => {
    let { game } = handle.props
    let { texts } = store
    let s = stateOf(game)
    let over = s.winners !== null
    let waiting = botToMove(game, s) !== null
    if (waiting) {
      // Rendering again, or leaving the game, cancels the throw; the next render plans it anew.
      handle.queueTask((signal) => {
        let timer = setTimeout(() => store.throwForBot(), BOT_DELAY_MS)
        signal.addEventListener('abort', () => clearTimeout(timer))
      })
    }
    let usesPad = (store.entry ?? usual) === 'pad'
    let Input = usesPad ? Pad : Board
    let input = {
      counts: (t: Dart) => countsNow(s, t),
      hit: (n: number, m: number) => store.hit(n, m),
      over,
      texts,
      waiting,
    }
    return (
      <div id="game" class={over ? 'over' : ''}>
        <Now game={game} s={s} texts={texts} usesPad={usesPad} />
        <section id="boardArea" mix={flow('var(--spacing-s)')}>
          {usesPad && isCricket(s) ? (
            <CricketPad s={s} cutThroat={game.cutThroat === true} {...input} />
          ) : (
            <Input {...input} />
          )}
          <div id="controls">
            <button
              type="button"
              id="miss"
              disabled={over}
              mix={on('click', () => store.hit(0, 1))}
            >
              {texts.miss} (0)
            </button>
            <button
              type="button"
              id="undo"
              disabled={game.throws.length === 0}
              mix={on('click', () => store.undo())}
            >
              {texts.undo}
            </button>
            <button
              type="button"
              id="entry"
              mix={on('click', () => store.setEntry(usesPad ? 'board' : 'pad'))}
            >
              {usesPad ? texts.boardShort : texts.pad}
            </button>
          </div>
        </section>
        <Side game={game} s={s} store={store} share={share} texts={texts} />
      </div>
    )
  }
}
