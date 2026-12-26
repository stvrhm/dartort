import { on } from 'remix/component'
import type { Handle } from 'remix/component'

import { averageOf, dartLabel, ranking, resultText } from '../format.ts'
import { BULL, DARTS_PER_TURN, HALF_TARGETS, HITS_TO_CLOSE, finishes, stateOf } from '../rules.ts'
import type { CricketState, Dart, Game, GameState } from '../rules.ts'
import type { Store } from '../store.ts'
import type { Texts } from '../texts.ts'
import { Board } from './board.tsx'
import { MarksTable, Tally } from './cricket.tsx'
import type { ListedPlayer } from './cricket.tsx'
import { cluster, flow, grid, repel } from './cube/compositions.ts'
import { goTo } from './header.tsx'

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

function isCricket(s: GameState): s is CricketState {
  return s.marks !== undefined
}

function halfTarget(s: GameState) {
  return s.round === undefined || s.winners ? undefined : HALF_TARGETS[s.round]
}

// Whether a dart counts right now; in Cricket, numbers everyone has closed don't.
function countsNow(s: GameState, t: Dart) {
  let target = halfTarget(s)
  if (target) {
    return target.hit(t)
  }
  if (s.needsDouble === true) {
    return t.m === 2
  }
  return !s.marks || s.winners !== null || s.marks.some((marks) => marks[t.n] < HITS_TO_CLOSE)
}

function listPlayers(game: Game, s: GameState, byRank: boolean): readonly ListedPlayer[] {
  let winners = s.winners ?? [s.player]
  if (byRank) {
    return ranking(game, s).map(({ i, rank }) => ({
      active: winners.includes(i),
      i,
      name: `${rank}. ${game.names[i]}`,
    }))
  }
  return game.names.map((name, i) => ({ active: winners.includes(i), i, name }))
}

function lastTurnText(game: Game, s: GameState, texts: Texts) {
  let { bust, halved, hits = 0, total } = s.last ?? { total: 0 }
  if (bust === true) {
    return texts.bust
  }
  if (halved === true) {
    return texts.halved
  }
  if (s.marks) {
    return game.cutThroat === true
      ? texts.marksScoredCutThroat(hits, total)
      : texts.marksScored(hits, total)
  }
  return texts.scored(total)
}

function messageText(game: Game, s: GameState, texts: Texts) {
  if (s.winners) {
    return texts.gameOver
  }
  return s.last ? `${game.names[s.last.player]}: ${lastTurnText(game, s, texts)}` : texts.firstHint
}

function aimText(aim: (typeof HALF_TARGETS)[number]['aim'], texts: Texts) {
  if (aim === 'double') {
    return texts.targetDouble
  }
  if (aim === 'treble') {
    return texts.targetTreble
  }
  return aim === BULL ? texts.bull : String(aim)
}

function targetText(s: GameState, texts: Texts) {
  let target = halfTarget(s)
  if (target && s.round !== undefined) {
    return texts.round(s.round + 1, HALF_TARGETS.length, aimText(target.aim, texts))
  }
  return s.needsDouble === true ? texts.hitDouble : ''
}

/** Whose turn it is, their score and darts, and what to aim for. */
function Now(handle: Handle<StateProps>) {
  return () => {
    let { game, s, texts } = handle.props
    let target = targetText(s, texts)
    return (
      <section id="now" mix={flow('var(--spacing-xs)')}>
        <div mix={repel('var(--spacing-s)')}>
          <div id="nowName">{s.winners ? resultText(game, s, texts) : game.names[s.player]}</div>
          <div id="nowScore">{s.scores[s.player]}</div>
        </div>
        {target !== '' && <p id="target">{target}</p>}
        <div id="darts">
          {Array.from({ length: DARTS_PER_TURN }, (_, i) => (
            <span key={i}>{i < s.darts.length ? dartLabel(s.darts[i], texts) : '–'}</span>
          ))}
        </div>
        {isCricket(s) && <Tally s={s} cutThroat={game.cutThroat === true} texts={texts} />}
        {!s.marks && game.mode !== 'half' && <Finishes game={game} s={s} texts={texts} />}
        <p id="msg" aria-live="polite">
          {messageText(game, s, texts)}
        </p>
      </section>
    )
  }
}

/** Ways to finish this turn. Always takes up its space, so the board doesn't move. */
function Finishes(handle: Handle<StateProps>) {
  return () => {
    let { game, s, texts } = handle.props
    let dartsLeft = DARTS_PER_TURN - s.darts.length
    let routes =
      s.winners || s.needsDouble === true
        ? []
        : finishes(s.scores[s.player], dartsLeft, game.doubleOut === true)
    return (
      <div
        id="finish"
        role="group"
        aria-label={texts.waysToFinish}
        mix={cluster('var(--spacing-2xs)')}
      >
        {routes.length > 0 && <span>{texts.toFinish}</span>}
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
    let players = listPlayers(game, s, byRank)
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
          <MarksTable s={s} players={players} texts={texts} />
        ) : (
          <ol id="scores" role="list">
            {players.map(({ i, name, active }) => (
              <li key={i} class={active ? 'active' : ''} aria-current={active ? 'true' : undefined}>
                <span class="name">{name}</span>
                <span class="score">{s.scores[i]}</span>
                <span class="avg">{texts.average(averageOf(s, i, texts))}</span>
              </li>
            ))}
          </ol>
        )}
        <p id="avgNote" class="hint">
          {texts.averageNote(s.marks ? texts.averageMarks : texts.averagePoints)}
        </p>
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
        </div>
      </section>
    )
  }
}

export function GameScreen(handle: Handle<GameProps>) {
  let { store, share } = handle.props

  return () => {
    let { game } = handle.props
    let { texts } = store
    let s = stateOf(game)
    let over = s.winners !== null
    return (
      <div id="game" class={over ? 'over' : ''}>
        <Now game={game} s={s} texts={texts} />
        <section id="boardArea" mix={flow('var(--spacing-s)')}>
          <Board
            texts={texts}
            over={over}
            counts={(t) => countsNow(s, t)}
            hit={(n, m) => store.hit(n, m)}
          />
          <div id="controls" mix={grid({ gutter: 'var(--spacing-xs)', minItemSize: '8rem' })}>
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
          </div>
        </section>
        <Side game={game} s={s} store={store} share={share} texts={texts} />
      </div>
    )
  }
}
