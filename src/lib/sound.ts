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

// ---------------------------------------------------------------------------
// The prize sound gets its own bus, because it is the one cue that is allowed
// to ring for a whole second: any other sound fades that bus out at once.
// ---------------------------------------------------------------------------
let prizeBus: GainNode | null = null
let prizeSources: AudioScheduledSourceNode[] = []

function prizeChannel(): GainNode | null {
  if (muted) return null
  if (!ctx) unlockAudio()
  if (!ctx) return null
  if (!prizeBus) {
    prizeBus = ctx.createGain()
    prizeBus.gain.value = 1
    prizeBus.connect(ctx.destination)
  }
  return prizeBus
}

/** Silence whatever is left of the prize sound. Safe to call any time. */
function stopPrize() {
  const bus = prizeBus
  const sources = prizeSources
  prizeBus = null
  prizeSources = []
  if (!bus || !ctx) return
  try {
    const now = ctx.currentTime
    bus.gain.cancelScheduledValues(now)
    bus.gain.setValueAtTime(bus.gain.value, now)
    bus.gain.linearRampToValueAtTime(0, now + 0.04)
    for (const source of sources) {
      try {
        source.stop(now + 0.06)
      } catch {
        /* already finished */
      }
    }
  } catch {
    /* ignore */
  }
}

function glide(
  from: number,
  to: number,
  start: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.09,
  dest?: AudioNode,
  register?: (s: AudioScheduledSourceNode) => void,
) {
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
    osc.connect(gain).connect(dest ?? ctx.destination)
    osc.start(ctx.currentTime + start)
    osc.stop(ctx.currentTime + start + duration + 0.05)
    register?.(osc)
  } catch {
    /* ignore */
  }
}

/** Filtered noise: whooshes, sparks, glitters. */
function noise(
  start: number,
  duration: number,
  opts: { type?: BiquadFilterType; freq?: number; sweepTo?: number; q?: number; volume?: number } = {},
  dest?: AudioNode,
  register?: (s: AudioScheduledSourceNode) => void,
) {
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
    src.connect(filter).connect(gain).connect(dest ?? c.destination)
    src.start(c.currentTime + start)
    register?.(src)
  } catch {
    /* ignore */
  }
}

function tone(
  freq: number,
  start: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.12,
  dest?: AudioNode,
  register?: (s: AudioScheduledSourceNode) => void,
) {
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
    osc.connect(gain).connect(dest ?? ctx.destination)
    osc.start(ctx.currentTime + start)
    osc.stop(ctx.currentTime + start + duration + 0.05)
    register?.(osc)
  } catch {
    /* ignore */
  }
}

export const sfx = {
  tap() {
    stopPrize()
    tone(660, 0, 0.08, 'sine', 0.05)
  },
  award() {
    stopPrize()
    tone(523, 0, 0.18)
    tone(659, 0.09, 0.18)
    tone(784, 0.18, 0.3)
  },
  deduct() {
    stopPrize()
    tone(392, 0, 0.2, 'triangle', 0.09)
    tone(311, 0.1, 0.28, 'triangle', 0.09)
  },
  attendance() {
    stopPrize()
    tone(587, 0, 0.12)
    tone(880, 0.08, 0.16)
  },
  save() {
    stopPrize()
    tone(523, 0, 0.12)
    tone(784, 0.1, 0.2)
  },
  error() {
    stopPrize()
    tone(220, 0, 0.25, 'sawtooth', 0.05)
  },
  delete() {
    stopPrize()
    tone(330, 0, 0.15, 'triangle', 0.08)
  },
  fanfare() {
    stopPrize()
    ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.35, 'triangle', 0.1))
  },
  /**
   * The skill sound: a prize. A bright sparkle, the winning arpeggio and a
   * warm chord that carries it to a little over two seconds — unless another
   * sound cuts in, which fades it out immediately.
   */
  skill() {
    stopPrize()
    const bus = prizeChannel()
    if (!bus) return
    const keep = (source: AudioScheduledSourceNode) => prizeSources.push(source)

    // A sparkle that rises first, like a hand lifting the lid of a gift.
    glide(1046, 2637, 0, 0.7, 'sine', 0.05, bus, keep)
    // The prize itself: a rising major arpeggio, each note left to ring.
    ;[659.25, 783.99, 987.77, 1318.51].forEach((f, i) => tone(f, i * 0.13, 0.95, 'triangle', 0.075, bus, keep))
    // A warm chord underneath, ringing for a second and a half.
    ;[523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.55 + i * 0.02, 1.6, 'sine', 0.05, bus, keep))
    // Glitter across the top.
    noise(0.1, 1.2, { freq: 2600, sweepTo: 6400, q: 0.9, volume: 0.035 }, bus, keep)
    // A high chime as the chord settles.
    tone(2637.02, 1.15, 1, 'sine', 0.03, bus, keep)
    // A last soft shimmer that carries the tail out.
    glide(1975.53, 3135.96, 1.55, 0.75, 'sine', 0.025, bus, keep)
  },
}
