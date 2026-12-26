// Keeps the screen on, where the browser can. It lets go by itself whenever the page is hidden.
export function canKeepAwake() {
  return 'wakeLock' in navigator
}

export class WakeLock {
  #wanted = false
  #asking = false
  #lock: WakeLockSentinel | null = null

  constructor(signal: AbortSignal) {
    document.addEventListener('visibilitychange', () => this.#update(), { signal })
    signal.addEventListener('abort', () => this.want(false))
  }

  want(wanted: boolean) {
    this.#wanted = wanted
    this.#update()
  }

  #update() {
    this.#apply().catch(() => {}) // Refused, such as on a low battery: the screen just turns off
  }
  async #apply() {
    if (!this.#wanted) {
      let lock = this.#lock
      this.#lock = null
      await lock?.release()
      return
    }
    let held = this.#lock !== null && !this.#lock.released
    if (held || this.#asking || !canKeepAwake() || document.visibilityState !== 'visible') {
      return
    }
    this.#asking = true
    try {
      this.#lock = await navigator.wakeLock.request('screen')
    } finally {
      this.#asking = false
    }
    if (!this.#wanted) {
      await this.#apply() // No longer wanted by the time it was granted
    }
  }
}
