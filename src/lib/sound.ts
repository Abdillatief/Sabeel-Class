// Sound effects synthesised with the Web Audio API — no audio files needed.
// Every call is guarded so an audio failure can never break an interaction.

let ctx: AudioContext | null = null
let muted = false
try {
  muted = localStorage.getItem('sabeel-sound-muted') === '1'
} catch {
  muted = false
}

export function isMuted() {
  return muted
}

export function setMuted(value: boolean) {
  muted = value
  try {
    localStorage.setItem('sabeel-sound-muted', value ? '1' : '0')
  } catch {
    /* ignore */
  }
}

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* ignore */
  }
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = 'sine', volume = 0.12) {
  if (muted) return
  try {
    if (!ctx) unlockAudio()
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0, ctx.currentTime + start)
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration)
    osc.connect(gain).connect(ctx.destination)
    osc.start(ctx.currentTime + start)
    osc.stop(ctx.currentTime + start + duration + 0.05)
  } catch {
    /* ignore */
  }
}

export const sfx = {
  tap() {
    tone(660, 0, 0.08, 'sine', 0.05)
  },
  award() {
    tone(523, 0, 0.18)
    tone(659, 0.09, 0.18)
    tone(784, 0.18, 0.3)
  },
  deduct() {
    tone(392, 0, 0.2, 'triangle', 0.09)
    tone(311, 0.1, 0.28, 'triangle', 0.09)
  },
  attendance() {
    tone(587, 0, 0.12)
    tone(880, 0.08, 0.16)
  },
  save() {
    tone(523, 0, 0.12)
    tone(784, 0.1, 0.2)
  },
  error() {
    tone(220, 0, 0.25, 'sawtooth', 0.05)
  },
  delete() {
    tone(330, 0, 0.15, 'triangle', 0.08)
  },
  fanfare() {
    ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.35, 'triangle', 0.1))
  },
}
