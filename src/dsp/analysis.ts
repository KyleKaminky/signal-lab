import type { Config, IQ, Result } from '../model'
import { fft, db } from './math'

export const traces = [
  'clean',
  'interference',
  'received',
  'recovered',
  'estimated',
  'noise',
  'reference',
  'adc',
  'tx',
  'composite',
  'cancelled',
] as const
export type Trace = (typeof traces)[number]
export const traceNames = {
  clean: 'Desired',
  interference: 'Interference',
  received: 'Received',
  recovered: 'Recovered',
  estimated: 'Reconstructed',
  noise: 'Noise',
  reference: 'Reference',
  adc: 'ADC input',
  tx: 'Transmitted',
  composite: 'Channel sum',
  cancelled: 'Canceller output',
}
export const colors = {
  clean: '#59e697',
  interference: '#ff744c',
  received: '#559cff',
  recovered: '#42e4ef',
  estimated: '#f5d169',
  noise: '#9aa8ba',
  reference: '#bf97ff',
  adc: '#ffa7d0',
  tx: '#b2f09d',
  composite: '#89bfff',
  cancelled: '#62edf4',
}
export const windows = ['Hann', 'Hamming', 'Blackman', 'Rectangular'] as const
export type AnalysisSettings = {
  size: number
  window: (typeof windows)[number]
  averages: number
  history: number
  waterfall: Trace
}
export const defaultAnalysis: AnalysisSettings = {
  size: 1024,
  window: 'Hann',
  averages: 8,
  history: 180,
  waterfall: 'received',
}
export function samples(r: Result, key: Trace) {
  return key === 'tx' ? r.tx.iq : r[key]
}
export function periodogram(size: number, fs: number, type: AnalysisSettings['window']) {
  const w = new Float64Array(size),
    block = new Float64Array(size * 2)
  let sum = 0
  for (let i = 0; i < size; i++) {
    const t = (Math.PI * 2 * i) / size
    const v =
      type === 'Hann'
        ? 0.5 - 0.5 * Math.cos(t)
        : type === 'Blackman'
          ? 0.42 - 0.5 * Math.cos(t) + 0.08 * Math.cos(2 * t)
          : type === 'Hamming'
            ? 0.54 - 0.46 * Math.cos(t)
            : 1
    w[i] = v
    sum += v * v
  }
  return (x: IQ, start = 0) => {
    for (let i = 0; i < size; i++) {
      block[2 * i] = x[2 * (i + start)] * w[i]
      block[2 * i + 1] = x[2 * (i + start) + 1] * w[i]
    }
    const f = fft(block),
      p = new Float64Array(size)
    for (let i = 0; i < size; i++) p[(i + size / 2) % size] = (f[i * 2] ** 2 + f[i * 2 + 1] ** 2) / (fs * sum)
    return p
  }
}
function lags(x: IQ, y: IQ) {
  // Complex normalized linear cross-correlation, zero padded to avoid wrap.
  const n = 2 ** Math.ceil(Math.log2(x.length)),
    buf = new Float64Array(2 * n)
  buf.set(x)
  const f = fft(buf)
  buf.set(y)
  const g = fft(buf)
  let a = 0,
    b = 0
  for (let i = 0; i < x.length; i++) {
    a += x[i] * x[i]
    b += y[i] * y[i]
  }
  const norm = Math.sqrt(a * b)
  for (let i = 0; i < f.length; i += 2) {
    const re = f[i] * g[i] + f[i + 1] * g[i + 1]
    f[i + 1] = f[i + 1] * g[i] - f[i] * g[i + 1]
    f[i] = re
  }
  const h = fft(f, true)
  return Float32Array.from({ length: x.length - 1 }, (_, i) => {
    const j = ((i + 1 - x.length / 2 + n) % n) * 2
    return norm ? Math.hypot(h[j], h[j + 1]) / norm : NaN
  })
}
export function analyze(c: Config, r: Result, a: AnalysisSettings) {
  const size = Math.min(a.size, 2 ** Math.floor(Math.log2(c.n)))
  const psd = periodogram(size, c.fs, a.window)
  function spectrum(iq: IQ) {
    const sums = new Float64Array(size),
      peak = new Float64Array(size)
    const count = Math.min(a.averages, Math.floor((2 * c.n) / size) - 1)
    for (let j = 0; j < count; j++) {
      const p = psd(iq, Math.round(((c.n - size) * j) / Math.max(1, count - 1)))
      for (let i = 0; i < size; i++) {
        sums[i] += p[i]
        peak[i] = Math.max(peak[i], p[i])
      }
    }
    return { power: Float32Array.from(sums, (v) => db(v / count)), peak: Float32Array.from(peak, db) }
  }
  const spectra = Object.fromEntries(traces.map((k) => [k, spectrum(samples(r, k))])) as Record<
    Trace,
    ReturnType<typeof spectrum>
  >
  const individual = r.individual.map(spectrum)
  const width = Math.min(512, size),
    line = periodogram(width, c.fs, a.window)
  const rows = Math.min(a.history, c.n - width + 1)
  const waterfall = new Float32Array(width * rows)
  for (let j = 0; j < rows; j++) {
    const p = line(samples(r, a.waterfall), Math.round(((c.n - width) * j) / (rows - 1)))
    for (let k = 0; k < width; k++) waterfall[j * width + k] = db(p[k])
  }
  const histogram = new Uint32Array(96)
  let vmax = 0
  for (const v of r.adc) vmax = Math.max(vmax, Math.abs(v))
  vmax = Math.max(vmax, 1e-8)
  for (const v of r.adc)
    histogram[Math.min(histogram.length - 1, Math.floor(((1 + v / vmax) * histogram.length) / 2))]++
  return {
    size,
    spectra,
    individual,
    waterfall,
    width,
    rows,
    correlation: lags(r.received, r.reference),
    histogram,
    vmax,
  }
}
export type Analysis = ReturnType<typeof analyze>
