import type { Config, IQ, Source } from '../../model'
import { fft, gaussian, lin, power, rng } from '../math'
import { radians, rotate, TAU } from '../kernels'
import { binaryCode, codeOrder, patternBits } from './codes'
import { rootRaisedCosine } from './pulse'

const mod = (a: number, n: number) => ((a % n) + n) % n

/** PN chip lookup. Nonrepeating PRNG chips can be addressed directly in
 *  either direction by advancing Mulberry32's additive state twice per chip. */
function pn(x: IQ, s: Source, fs: number, position: number) {
  const rate = Math.min(1, s.chipRate / fs)
  const order = codeOrder(s.length, s.sequence === 'Gold')
  const pattern = patternBits(s.pattern)
  const natural = s.sequence === 'Pattern' ? pattern.length : 2 ** order - 1
  const size = Math.ceil((x.length / 2) * rate) + 1
  const length = s.repeat ? s.length : s.sequence === 'PRNG' ? size : natural
  const offset = s.repeat || s.sequence !== 'PRNG' ? mod(position, length) : 0
  const chips = new Float64Array(2 * Math.min(length, offset + size))
  if (s.sequence === 'PRNG') {
    const random = rng(s.seed + (s.repeat ? 0 : Math.imul(2 * position, 0x6d2b79f5)))
    for (let j = 0; j < chips.length; j++) chips[j] = random() < 0.5 ? -Math.SQRT1_2 : Math.SQRT1_2
  } else if (s.sequence === 'Pattern') {
    for (let j = 0; j < chips.length; j += 2) chips[j] = pattern[(j >> 1) % pattern.length] ? 1 : -1
  } else {
    const code = binaryCode(order, s.seed, s.sequence === 'Gold', chips.length >> 1)
    for (let j = 0; j < chips.length; j += 2) chips[j] = code[j >> 1]
  }
  for (let k = 0; k < x.length / 2; k++) {
    const chip = (Math.floor(k * rate) + offset) % length
    x[2 * k] = chips[2 * chip]
    x[2 * k + 1] = chips[2 * chip + 1]
  }
}

function spectralNoise(x: IQ, s: Source, fs: number) {
  const n = Math.max(2, 2 ** Math.ceil(Math.log2(x.length / 2)))
  const bins = new Float64Array(2 * n)
  const random = rng(s.seed)
  for (let k = 0; k < n; k++) {
    const f = Math.min(k, n - k)
    const a = f > (n * s.bandwidth) / (2 * fs) ? 0 : s.kind === 'Colored' ? 1 / Math.sqrt(Math.max(1, f)) : 1
    bins[2 * k] = a * gaussian(random)
    bins[2 * k + 1] = a * gaussian(random)
  }
  x.set(fft(bins, true).subarray(0, x.length))
}

/** Independent QPSK source, β=0.35. Interpolate a tabulated continuous
 *  root-raised-cosine pulse so spectral sweeps need no integer rate rounding. */
function modulated(x: IQ, s: Source, fs: number) {
  const scale = 128
  const h = rootRaisedCosine(scale, 0.35)
  const rate = Math.max(0, Math.min(1, s.bandwidth / fs)) / 1.35
  const symbols = new Int8Array(2 * (Math.ceil((x.length / 2) * rate) + 13))
  const random = rng(s.seed)
  for (let j = 0; j < symbols.length; j++) symbols[j] = random() < 0.5 ? -1 : 1
  for (let k = 0; k < x.length / 2; k++) {
    const t = k * rate
    let i = 0,
      q = 0
    for (let j = Math.ceil(t); j <= t + 12; j++) {
      const coord = (t - j + 12) * scale
      const a = Math.floor(coord),
        w = coord - a
      const weight = (1 - w) * h[a] + w * (h[a + 1] || 0)
      i += symbols[2 * j] * weight
      q += symbols[2 * j + 1] * weight
    }
    x[2 * k] = i
    x[2 * k + 1] = q
  }
}

function baseband(x: IQ, s: Source, fs: number, position: number) {
  const random = rng(s.seed)
  const n = x.length / 2
  switch (s.kind) {
    case 'PN':
      return pn(x, s, fs, position)
    case 'Band-limited':
    case 'Colored':
      return spectralNoise(x, s, fs)
    case 'Co-channel':
    case 'Adjacent':
      return modulated(x, s, fs)
    case 'CW':
      for (let k = 0; k < n; k++) x[2 * k] = 1
      return
    case 'Multitone': {
      const phases = Float64Array.from({ length: 5 }, () => TAU * random())
      for (let k = 0; k < n; k++) {
        for (let j = 0; j < 5; j++) {
          const angle = (TAU * (j - 2) * s.bandwidth * k) / (4 * fs) + phases[j]
          x[2 * k] += Math.cos(angle)
          x[2 * k + 1] += Math.sin(angle)
        }
      }
      return
    }
    case 'Recording': {
      const segment = Float64Array.from({ length: 2 * s.length }, () => gaussian(random))
      for (let k = 0; k < n; k++) {
        const j = mod(k + position, s.length)
        x[2 * k] = segment[2 * j]
        x[2 * k + 1] = segment[2 * j + 1]
      }
      return
    }
    case 'Chirp':
    case 'Wandering': {
      const period = s.period / 1000
      for (let k = 0; k < n; k++) {
        const t = (k / fs) % period
        // Both frequency laws integrate to zero phase change each period.
        const phase =
          s.kind === 'Chirp'
            ? ((TAU * s.sweep) / 2) * t * (t / period - 1)
            : ((s.sweep * period) / 2) * (1 - Math.cos((TAU * t) / period))
        x[2 * k] = Math.cos(phase)
        x[2 * k + 1] = Math.sin(phase)
      }
      return
    }
    case 'Gaussian':
    case 'Impulse':
    case 'Pulsed': {
      const interval = (fs * s.pri) / 1000
      const gate = rng(s.seed ^ 0x34018bbd)
      for (let k = 0; k < n; k++) {
        const on =
          s.kind === 'Gaussian' ||
          (s.kind === 'Impulse' ? gate() < s.duty / 100 : k % interval < (interval * s.duty) / 100)
        const i = gaussian(random),
          q = gaussian(random)
        if (on) {
          x[2 * k] = i
          x[2 * k + 1] = q
        }
      }
    }
  }
}

/** Source power is measured over its start/duration window, including pulse gaps.
 *  For a full-length burst without propagation loss this realizes exactly the requested JSR. */
export function interfere(s: Source, c: Config, position = 0): IQ {
  const iq = new Float64Array(2 * c.n)
  const first = Math.max(0, Math.round((s.start * c.fs) / 1000))
  const end = s.duration ? Math.min(c.n, first + Math.round((c.fs * s.duration) / 1000)) : c.n
  if (!s.enabled || first >= end) return iq
  const x = iq.subarray(2 * first, 2 * end)
  baseband(x, s, c.fs, Math.trunc(position))
  const p = power(x)
  if (p > 0) rotate(x, Math.sqrt(lin(c.signal.power + s.jsr) / p), s.phase * radians, s.offset / c.fs)
  return iq
}
