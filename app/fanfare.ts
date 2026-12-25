// A short fanfare made with Web Audio, so there is no sound file to load.
const G = 392
const C = 523.25
const E = 659.25
const G2 = 783.99
const C2 = 1046.5
// Pitch, start and length of each note; the last four are the final chord.
const NOTES = [
  [G, 0, 0.14],
  [C, 0.15, 0.14],
  [E, 0.3, 0.14],
  [G2, 0.45, 0.28],
  [E, 0.75, 0.14],
  [C, 0.9, 1.3],
  [E, 0.9, 1.3],
  [G2, 0.9, 1.3],
  [C2, 0.9, 1.3],
] as const

let audio: AudioContext | undefined

export function playFanfare() {
  try {
    audio ??= new AudioContext()
    audio.resume().catch(() => {}) // Refused: the game carries on silently
    for (let [pitch, at, length] of NOTES) {
      let start = audio.currentTime + 0.05 + at
      let osc = audio.createOscillator()
      let gain = audio.createGain()
      osc.type = 'triangle'
      osc.frequency.value = pitch
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.2, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, start + length)
      osc.connect(gain).connect(audio.destination)
      osc.start(start)
      osc.stop(start + length)
    }
  } catch {
    // No audio available: the game carries on silently.
  }
}
