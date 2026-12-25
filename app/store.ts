// The app's data and everything that can be done with it. Components listen for `change` and call these methods.
import { TypedEventTarget } from 'remix/component'
import { playFanfare } from './fanfare.ts'
import { stateOf } from './rules.ts'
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
}
export interface Player {
  readonly id: number
  readonly name: string
}

/** What is stored; older versions wrote fewer fields. */
interface Saved extends Partial<Settings> {
  readonly names: readonly string[]
  readonly muted?: boolean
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

export class Store extends TypedEventTarget<{ change: Event }> {
  players: readonly Player[]
  settings: Settings = { cutThroat: false, doubleIn: false, doubleOut: false, mode: '301' }
  /** Every saved game, oldest first. */
  games: readonly Game[] = []
  /** The open game, always an element of `games`. */
  game: Game | null = null
  muted = false
  language: Language
  /** List players by rank instead of throwing order. */
  showRanking = false
  saveFailed = false
  #storage: Storage
  #nextId = 0
  #languageChosen = false

  constructor(storage: Storage, browserLanguages: readonly string[]) {
    super()
    this.#storage = storage
    this.players = [this.#player(''), this.#player('')]
    this.language = detectLanguage(browserLanguages)
    this.#load()
  }

  get texts() {
    return TEXTS[this.language]
  }
  #player(name: string): Player {
    return { id: this.#nextId++, name }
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
    if (isLanguage(data.language)) {
      this.language = data.language
      this.#languageChosen = true
    }
    this.players = data.names.map((name) => this.#player(name))
    this.settings = {
      cutThroat: data.cutThroat === true,
      doubleIn: data.doubleIn === true,
      doubleOut: data.doubleOut === true,
      mode: data.mode ?? '301',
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
          current: this.game ? this.games.indexOf(this.game) : -1,
          games: this.games,
          language: this.#languageChosen ? this.language : undefined,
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
    this.#languageChosen = true
    this.#save()
  }
  rename(player: Player, name: string) {
    this.players = this.players.map((p) => (p === player ? { id: p.id, name } : p))
    this.#changed()
  }
  addPlayer() {
    if (this.players.length < MAX_PLAYERS) {
      this.players = [...this.players, this.#player('')]
    }
    this.#changed()
  }
  removePlayer(player: Player) {
    this.players = this.players.filter((p) => p !== player)
    this.#changed()
  }
  movePlayer(from: number, step: -1 | 1) {
    let players = [...this.players]
    let to = from + step
    ;[players[from], players[to]] = [players[to], players[from]]
    this.players = players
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
    this.#begin(
      this.settings,
      this.players.map((p, i) => (p.name.trim() === '' ? this.texts.player(i + 1) : p.name.trim())),
    )
  }
  #begin({ mode, doubleIn, doubleOut, cutThroat }: Partial<Settings>, names: readonly string[]) {
    this.game = { cutThroat, doubleIn, doubleOut, mode, names, started: Date.now(), throws: [] }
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
  hit(n: number, m: number) {
    if (this.game && !stateOf(this.game).winners) {
      let changed = this.#setThrows(this.game, [...this.game.throws, { m, n }])
      if (stateOf(changed).winners) {
        this.#playSound()
      }
    }
  }
  undo() {
    if (this.game) {
      this.#setThrows(this.game, this.game.throws.slice(0, -1))
    }
  }
  /** Clears the open game, or starts another one like it if it is finished. */
  restart() {
    if (this.game && stateOf(this.game).winners) {
      this.#begin(this.game, this.game.names) // The finished game stays in the list
    } else if (this.game) {
      this.#setThrows(this.game, [])
    }
  }
  toggleRanking() {
    this.showRanking = !this.showRanking
    this.#changed()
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
