// Sound effects synthesised with the Web Audio API — no audio files needed.
// Every call is guarded so an audio failure can never break an interaction.
import type { FxId } from './skillFx'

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

// A short low impact that opens every skill cue, so the effect has weight.
function impact() {
  glide(120, 45, 0, 0.28, 'sine', 0.09)
  noise(0, 0.12, { type: 'lowpass', freq: 400, volume: 0.05 })
}

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* ignore */
  }
}

function glide(from: number, to: number, start: number, duration: number, type: OscillatorType = 'sine', volume = 0.09) {
  if (muted) return
  try {
    if (!ctx) unlockAudio()
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(from, ctx.currentTime + start)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), ctx.currentTime + start + duration)
    gain.gain.setValueAtTime(0, ctx.currentTime + start)
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + start + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration)
    osc.connect(gain).connect(ctx.destination)
    osc.start(ctx.currentTime + start)
    osc.stop(ctx.currentTime + start + duration + 0.05)
  } catch {
    /* ignore */
  }
}

/** Filtered noise: whooshes, sparks, rumbles. */
function noise(start: number, duration: number, opts: { type?: BiquadFilterType; freq?: number; sweepTo?: number; q?: number; volume?: number } = {}) {
  if (muted) return
  try {
    if (!ctx) unlockAudio()
    if (!ctx) return
    const c = ctx
    const length = Math.max(1, Math.floor(c.sampleRate * duration))
    const buffer = c.createBuffer(1, length, c.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
    const src = c.createBufferSource()
    src.buffer = buffer
    const filter = c.createBiquadFilter()
    filter.type = opts.type ?? 'bandpass'
    filter.frequency.setValueAtTime(opts.freq ?? 800, c.currentTime + start)
    if (opts.sweepTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.sweepTo), c.currentTime + start + duration)
    filter.Q.value = opts.q ?? 1
    const gain = c.createGain()
    gain.gain.setValueAtTime(0, c.currentTime + start)
    gain.gain.linearRampToValueAtTime(opts.volume ?? 0.07, c.currentTime + start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + start + duration)
    src.connect(filter).connect(gain).connect(c.destination)
    src.start(c.currentTime + start)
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
  /** A short signature cue per skill effect (all synthesised, anime-inspired). */
  skill(id: FxId) {
    impact()
    switch (id) {
      case 'sharingan':
        // metallic shimmer falling into a low, ominous hum
        noise(0, 0.55, { freq: 1400, sweepTo: 200, q: 7, volume: 0.08 })
        glide(880, 200, 0.02, 0.55, 'sine', 0.06)
        tone(1568, 0.16, 0.5, 'triangle', 0.05)
        tone(1046, 0.28, 0.7, 'sine', 0.04)
        break
      case 'rasengan':
        // swirling orb: noise spiralling up under a rising hum
        noise(0, 0.95, { freq: 320, sweepTo: 2400, q: 2.5, volume: 0.07 })
        glide(170, 640, 0, 0.85, 'sawtooth', 0.045)
        glide(260, 780, 0.12, 0.7, 'sine', 0.04)
        break
      case 'chidori':
        // crackling static and a short zap
        ;[0, 0.05, 0.11, 0.17, 0.24, 0.32].forEach((t, i) =>
          noise(t, 0.06, { type: 'highpass', freq: 2400 + i * 280, q: 0.7, volume: 0.075 }),
        )
        glide(2600, 380, 0.02, 0.4, 'sawtooth', 0.05)
        break
      case 'hiraishin':
        // yellow flash: instant whoosh + two high blips
        noise(0, 0.32, { freq: 3200, sweepTo: 280, q: 1.6, volume: 0.09 })
        tone(1760, 0.03, 0.12, 'sine', 0.06)
        tone(2349, 0.1, 0.16, 'sine', 0.04)
        break
      case 'clone':
        // two soft smoke puffs
        noise(0, 0.14, { type: 'lowpass', freq: 700, volume: 0.07 })
        noise(0.15, 0.14, { type: 'lowpass', freq: 520, volume: 0.06 })
        tone(300, 0.02, 0.12, 'triangle', 0.05)
        break
      case 'susanoo':
        // deep boom under a dark, wide chord
        glide(95, 52, 0, 1.2, 'sine', 0.11)
        ;[130, 155, 196].forEach((f, i) => tone(f, 0.06 + i * 0.03, 1.25, 'sawtooth', 0.024))
        noise(0, 0.8, { type: 'lowpass', freq: 240, volume: 0.06 })
        break
      case 'truth':
        // gathering light: rising sweep into a bell
        glide(220, 1500, 0, 0.7, 'sine', 0.07)
        noise(0, 0.8, { freq: 520, sweepTo: 4200, q: 1.3, volume: 0.06 })
        tone(1046, 0.45, 0.7, 'triangle', 0.05)
        break
      case 'amaterasu':
        // black flame: low rumble with a slow, dark swell
        glide(72, 40, 0, 1.2, 'sine', 0.12)
        noise(0, 1, { freq: 1800, sweepTo: 110, q: 3, volume: 0.07 })
        tone(98, 0.1, 1, 'sawtooth', 0.03)
        break
      default:
        ;[784, 1046, 1318].forEach((f, i) => tone(f, i * 0.07, 0.3, 'triangle', 0.07))
    }
  },
}
