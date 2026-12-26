// The app's data and everything that can be done with it. Components listen for `change` and call these methods.
import { TypedEventTarget } from 'remix/component'
import { playFanfare } from './fanfare.ts'
import { BOT_AVERAGES, aimFor, throwAt } from './bot.ts'
import { botToMove, hasLegs, stateOf } from './rules.ts'
import type { Dart, Game, Mode } from './rules.ts'
import { TEXTS, detectLanguage, isLanguage } from './texts.ts'
import type { Language } from './texts.ts'

export const MAX_PLAYERS = 10
const KEY = 'darts301' // Also used by the version before Remix, so older saved games keep working

export interface Settings {
  readonly mode: Mode
  readonly cutThroat: boolean
  readonly doubleIn: boolean
  readonly doubleOut: boolean
  readonly masterOut: boolean
  /** Legs that win a set, and sets that win the game. */
  readonly legs: number
  readonly sets: number
}
/** What darts are entered on: the drawn board or the number pad. */
export type Entry = 'board' | 'pad'
const DEFAULT_BOT_AVERAGE = 50
export interface Player {
  readonly id: number
  readonly name: string
  /** The average a computer plays at; null for a person. */
  readonly bot: number | null
}

/** What is stored; older versions wrote fewer fields. */
interface Saved extends Partial<Settings> {
  readonly names: readonly string[]
  readonly muted?: boolean
  /** For each name, the average a computer plays at. */
  readonly bots?: readonly (number | null)[]
  readonly keepAwake?: boolean
  /** Missing until the player chooses one; the size of the screen decides then. */
  readonly entry?: Entry | null
  /** Missing until the player chooses one; the browser's language is used then. */
  readonly language?: Language
  readonly games?: readonly Game[]
  /** The index of the open game, -1 for none. */
  readonly current?: number
  /** Before several games could be saved, the only one. */
  readonly game?: Game | null
}

function isSaved(data: unknown): data is Saved {
  return typeof data === 'object' && data !== null && 'names' in data && Array.isArray(data.names)
}

function rotate<T>(list: readonly T[]): readonly T[] {
  return [...list.slice(1), ...list.slice(0, 1)]
}

export class Store extends TypedEventTarget<{ change: Event }> {
  players: readonly Player[]
  settings: Settings = {
    cutThroat: false,
    doubleIn: false,
    doubleOut: false,
    legs: 1,
    masterOut: false,
    mode: '301',
    sets: 1,
  }
  /** Every saved game, oldest first. */
  games: readonly Game[] = []
  /** The open game, always an element of `games`. */
  game: Game | null = null
  muted = false
  /** Keep the screen on during a game. */
  keepAwake = true
  /** What the player chose to enter darts on; null until then. */
  entry: Entry | null = null
  language: Language
  /** List players by rank instead of throwing order. */
  showRanking = false
  saveFailed = false
  #storage: Storage
  #nextId = 0
  /** Kept apart from `language`, because an address like `/de/` only sets that one. */
  #chosenLanguage: Language | undefined

  /** `pageLanguage` is the one the address asks for; it comes before the chosen one and the browser's. */
  constructor(
    storage: Storage,
    browserLanguages: readonly string[],
    pageLanguage: Language | null = null,
  ) {
    super()
    this.#storage = storage
    this.players = [this.#player(''), this.#player('')]
    this.#load()
    this.language = pageLanguage ?? this.#chosenLanguage ?? detectLanguage(browserLanguages)
  }

  get texts() {
    return TEXTS[this.language]
  }
  #player(name: string, bot: number | null = null): Player {
    return { bot, id: this.#nextId++, name }
  }
  #changed() {
    this.dispatchEvent(new Event('change'))
  }

  #load() {
    let data: unknown
    try {
      data = JSON.parse(this.#storage.getItem(KEY) ?? 'null')
    } catch {
      return // Unreadable data: start fresh
    }
    if (!isSaved(data)) {
      return
    }
    this.muted = data.muted === true
    this.keepAwake = data.keepAwake !== false
    if (data.entry === 'board' || data.entry === 'pad') {
      this.entry = data.entry
    }
    if (isLanguage(data.language)) {
      this.#chosenLanguage = data.language
    }
    this.players = data.names.map((name, i) => this.#player(name, data.bots?.[i]))
    this.settings = {
      cutThroat: data.cutThroat === true,
      doubleIn: data.doubleIn === true,
      doubleOut: data.doubleOut === true,
      legs: data.legs ?? 1,
      masterOut: data.masterOut === true,
      mode: data.mode ?? '301',
      sets: data.sets ?? 1,
    }
    if (data.games) {
      this.games = data.games
      this.game = data.games[data.current ?? -1] ?? null
    } else if (data.game) {
      this.games = [data.game]
      this.game = data.game
    }
  }

  #save() {
    try {
      this.#storage.setItem(
        KEY,
        JSON.stringify({
          ...this.settings,
          bots: this.players.map((p) => p.bot),
          current: this.game ? this.games.indexOf(this.game) : -1,
          entry: this.entry,
          games: this.games,
          keepAwake: this.keepAwake,
          language: this.#chosenLanguage,
          muted: this.muted,
          names: this.players.map((p) => p.name),
        } satisfies Saved),
      )
      this.saveFailed = false
    } catch {
      this.saveFailed = true
    }
    this.#changed()
  }

  // Setup. These are saved once a game starts.
  set(settings: Partial<Settings>) {
    this.settings = { ...this.settings, ...settings }
    this.#changed()
  }
  /** Saved right away, so the choice also holds without starting a game. */
  setLanguage(language: Language) {
    this.language = language
    this.#chosenLanguage = language
    this.#save()
  }
  rename(player: Player, name: string) {
    this.players = this.players.map((p) => (p === player ? { ...p, name } : p))
    this.#changed()
  }
  addPlayer() {
    if (this.players.length < MAX_PLAYERS) {
      this.players = [...this.players, this.#player('')]
    }
    this.#changed()
  }
  addBot() {
    if (this.players.length < MAX_PLAYERS) {
      this.players = [...this.players, this.#player('', DEFAULT_BOT_AVERAGE)]
    }
    this.#changed()
  }
  setBot(player: Player, bot: number) {
    if (BOT_AVERAGES.includes(bot)) {
      this.players = this.players.map((p) => (p === player ? { ...p, bot } : p))
    }
    this.#changed()
  }
  /** A game needs at least one person. */
  canRemove(player: Player) {
    return player.bot !== null || this.players.filter((p) => p.bot === null).length > 1
  }
  removePlayer(player: Player) {
    this.players = this.players.filter((p) => p !== player)
    this.#changed()
  }
  /** Moves a player to another place; those in between move up or down by one. */
  movePlayer(from: number, to: number) {
    this.players = this.players.toSpliced(from, 1).toSpliced(to, 0, this.players[from])
    this.#changed()
  }
  shuffle() {
    let players = [...this.players]
    for (let i = players.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1))
      ;[players[i], players[j]] = [players[j], players[i]]
    }
    this.players = players
    this.#changed()
  }

  // Games.
  start() {
    let { legs, sets, ...rules } = this.settings
    let names = this.players.map((p, i) => {
      if (p.bot !== null) {
        return this.texts.botName(p.bot)
      }
      return p.name.trim() === '' ? this.texts.player(i + 1) : p.name.trim()
    })
    this.#begin({
      ...rules,
      ...(hasLegs(rules.mode) && { legs, sets }),
      ...(this.players.some((p) => p.bot !== null) && { bots: this.players.map((p) => p.bot) }),
      names,
    })
  }
  #begin(game: Omit<Game, 'started' | 'throws'>) {
    this.game = { ...game, started: Date.now(), throws: [] }
    this.games = [...this.games, this.game]
    this.#save()
  }
  open(game: Game) {
    this.game = game
    this.#save()
  }
  close() {
    if (this.game?.throws.length === 0) {
      // Nothing played, nothing to keep.
      this.games = this.games.filter((g) => g !== this.game)
    }
    this.game = null
    this.#save()
  }
  remove(game: Game) {
    this.games = this.games.filter((g) => g !== game)
    this.#save()
  }

  // The open game.
  #setThrows(game: Game, throws: readonly Dart[]) {
    let changed = { ...game, throws }
    this.games = this.games.map((g) => (g === game ? changed : g))
    this.game = changed
    this.#save()
    return changed
  }
  /** A person's dart; ignored while the computer throws. */
  hit(n: number, m: number) {
    if (this.game && botToMove(this.game) === null) {
      this.#throw({ m, n })
    }
  }
  /** Throws the computer's next dart, if it is its turn. */
  throwForBot() {
    let average = this.game ? botToMove(this.game) : null
    if (this.game && average !== null) {
      this.#throw(throwAt(aimFor(this.game), average))
    }
  }
  #throw(dart: Dart) {
    if (this.game && !stateOf(this.game).winners) {
      let changed = this.#setThrows(this.game, [...this.game.throws, dart])
      if (stateOf(changed).winners) {
        this.#playSound()
      }
    }
  }
  /** Takes back the last dart a person threw, and the computer's darts after it. */
  undo() {
    if (this.game) {
      let { game } = this
      let throws = game.throws.slice(0, -1)
      while (throws.length > 0 && botToMove({ ...game, throws }) !== null) {
        throws = throws.slice(0, -1)
      }
      this.#setThrows(game, throws)
    }
  }
  /** Clears the open game, or starts another one like it if it is finished. */
  restart() {
    if (this.game && stateOf(this.game).winners) {
      // The finished game stays in the list. The next player starts this one.
      let { names, bots, started: _, throws: __, ...rules } = this.game
      this.#begin({ ...rules, ...(bots && { bots: rotate(bots) }), names: rotate(names) })
    } else if (this.game) {
      this.#setThrows(this.game, [])
    }
  }
  toggleRanking() {
    this.showRanking = !this.showRanking
    this.#changed()
  }
  setEntry(entry: Entry) {
    this.entry = entry
    this.#save()
  }
  toggleKeepAwake() {
    this.keepAwake = !this.keepAwake
    this.#save()
  }
  toggleSound() {
    this.muted = !this.muted
    this.#save()
    this.#playSound() // Turning it on plays a sample
  }
  #playSound() {
    if (!this.muted) {
      playFanfare()
    }
  }
}
