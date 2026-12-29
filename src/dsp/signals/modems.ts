import type { IQ, Modulation, Signal } from '../../model'
import { fft } from '../math'
import { TAU } from '../kernels'

/** Array indices are binary labels. Spatial neighbours differ in one bit. */
export function alphabet(modulation: Modulation): IQ {
  if (modulation === 'OOK') return new Float64Array([0, 0, Math.SQRT2, 0])
  if (modulation === '8-PSK') {
    const out = new Float64Array(16)
    for (let i = 0; i < 8; i++) {
      const j = 2 * (i ^ (i >>> 1))
      out[j] = Math.cos((i * TAU) / 8)
      out[j + 1] = Math.sin((i * TAU) / 8)
    }
    return out
  }
  const m =
    modulation === '64-QAM'
      ? 8
      : modulation === '16-QAM'
        ? 4
        : modulation === 'OFDM' || modulation === 'QPSK'
          ? 2
          : 0
  if (!m) return new Float64Array([-1, 0, 1, 0])
  const out = new Float64Array(2 * m * m)
  const norm = Math.sqrt((2 * (m * m - 1)) / 3)
  for (let i = 0; i < m; i++) {
    for (let q = 0; q < m; q++) {
      const j = 2 * ((i ^ (i >>> 1)) * m + (q ^ (q >>> 1)))
      out[j] = (2 * i - m + 1) / norm
      out[j + 1] = (2 * q - m + 1) / norm
    }
  }
  return out
}

export function mapBits(bits: Uint8Array, ideal: IQ) {
  const bps = Math.log2(ideal.length / 2)
  const symbols = new Float64Array(2 * Math.floor(bits.length / bps))
  for (let k = 0; k < symbols.length; k += 2) {
    let index = 0
    for (let j = 0; j < bps; j++) index = 2 * index + bits[(k >> 1) * bps + j]
    symbols[k] = ideal[2 * index]
    symbols[k + 1] = ideal[2 * index + 1]
  }
  return symbols
}

export function sliceSymbols(symbols: IQ, ideal: IQ) {
  const bps = Math.log2(ideal.length / 2)
  const bits = new Uint8Array(bps * (symbols.length / 2))
  for (let k = 0; k < symbols.length; k += 2) {
    let best = Infinity,
      index = 0
    for (let j = 0; j < ideal.length; j += 2) {
      const d = (symbols[k] - ideal[j]) ** 2 + (symbols[k + 1] - ideal[j + 1]) ** 2
      if (d < best) {
        best = d
        index = j >> 1
      }
    }
    for (let j = 0; j < bps; j++) bits[(k >> 1) * bps + j] = (index >> (bps - j - 1)) & 1
  }
  return bits
}

export function blockSize(s: Signal) {
  return s.modulation === 'OFDM'
    ? s.subcarriers + Math.min(s.prefix, s.subcarriers)
    : s.sps * (s.modulation === 'DSSS' ? s.spreading : 1)
}

export function ofdm(iq: IQ, symbols: IQ, s: Signal) {
  const n = s.subcarriers
  const cp = blockSize(s) - n
  for (let k = 0; k < symbols.length; k += 2 * n) {
    const frame = fft(symbols.subarray(k, k + 2 * n), true)
    const start = (k / n) * (n + cp)
    for (let j = 0; j < 2 * (n + cp) && j + start < iq.length; j++) {
      iq[j + start] = Math.sqrt(n) * frame[(j + 2 * (n - cp)) % (2 * n)]
    }
  }
}

export function unprefix(iq: IQ, s: Signal) {
  const n = s.subcarriers
  const block = blockSize(s)
  const cp = block - n
  const symbols = new Float64Array(2 * n * Math.floor(iq.length / (2 * block)))
  for (let k = 0; k < symbols.length; k += 2 * n) {
    const start = (k / n) * block + 2 * cp
    const frame = fft(iq.subarray(start, start + n * 2))
    for (let j = 0; j < frame.length; j++) symbols[k + j] = frame[j] / Math.sqrt(n)
  }
  return symbols
}

export function spread(symbols: IQ, code: Int8Array) {
  const chips = new Float64Array(symbols.length * code.length)
  for (let k = 0; k < symbols.length; k += 2) {
    for (let j = 0; j < code.length; j++) chips[k * code.length + 2 * j] = symbols[k] * code[j]
  }
  return chips
}

export function despread(chips: IQ, code: Int8Array) {
  const count = Math.floor(chips.length / (2 * code.length))
  const symbols = new Float64Array(2 * count)
  for (let k = 0; k < symbols.length; k += 2) {
    for (let j = 0; j < code.length; j++) {
      const p = k * code.length + 2 * j
      symbols[k] += (chips[p] * code[j]) / code.length
      symbols[k + 1] += (chips[p + 1] * code[j]) / code.length
    }
  }
  return symbols
}

/** Symmetric Gaussian low pass with BT = 0.5. Convolve rectangular symbols
 *  via the cumulative impulse response to avoid quadratic work in samples/chip. */
function gaussianPulse(sps: number) {
  const radius = 2 * sps
  const sigma = (sps * Math.sqrt(Math.log(2))) / (TAU * 0.5)
  const integral = new Float64Array(2 * radius + 2)
  for (let j = -radius; j <= radius; j++) {
    integral[j + radius + 1] = integral[j + radius] + Math.exp(-0.5 * (j / sigma) ** 2)
  }
  const pulse = new Float64Array(sps + 2 * radius)
  for (let j = 0; j < pulse.length; j++) {
    pulse[j] =
      (integral[Math.min(2 * radius + 1, j + 1)] - integral[Math.max(0, j + 1 - sps)]) /
      integral[2 * radius + 1]
  }
  return pulse
}

export function fsk(iq: IQ, symbols: IQ, s: Signal, fs: number) {
  const { sps } = s
  const smooth = s.modulation === 'GFSK'
  const pulse = smooth ? gaussianPulse(sps) : new Float64Array(sps).fill(1)
  const radius = (pulse.length - sps) / 2
  const count = Math.min((symbols.length * sps) / 2, iq.length / 2)
  for (let k = 0; k < symbols.length; k += 2) {
    const start = (k / 2) * sps - radius
    const stop = Math.min(count - start, pulse.length)
    for (let j = Math.max(0, -start); j < stop; j++) iq[2 * (j + start)] += pulse[j] * symbols[k]
  }
  const step = (TAU * s.deviation) / fs
  let phase = 0
  for (let k = 0; k < 2 * count; k += 2) {
    phase += iq[k] * step
    iq[k] = Math.cos(phase)
    iq[k + 1] = Math.sin(phase)
  }
}

/** Differential phase detector. Initial transmitter phase is synchronized. */
export function discriminator(iq: IQ, deviation: number, fs: number, sps: number, stereo: boolean) {
  const stride = stereo ? 2 : 1
  const count = Math.floor(iq.length / (sps * 2))
  const out = new Float64Array(count * stride)
  let prevI = 1,
    prevQ = 0
  const divisor = (TAU * deviation * sps) / fs
  for (let k = 0; k < count; k++) {
    let phase = 0
    for (let j = 0; j < sps; j++) {
      const p = 2 * (k * sps + j)
      const i = iq[p],
        q = iq[p + 1]
      phase += Math.atan2(prevI * q - prevQ * i, prevI * i + prevQ * q)
      prevI = i
      prevQ = q
    }
    out[k * stride] = divisor ? phase / divisor : 0
  }
  return out
}
