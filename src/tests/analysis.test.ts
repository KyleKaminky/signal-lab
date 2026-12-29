import { describe, expect, it } from 'vitest'
import { analyze, defaultAnalysis, periodogram, windows } from '../dsp/analysis'
import { rng, gaussian } from '../dsp/math'
import { simulate } from '../simulation/engine'
import { preset } from '../simulation/presets'
import type { IQ } from '../model'

const TAU = Math.PI * 2
const fs = 1_024_000

function carrier(n: number, bin: number, amplitude = 1, phase = 0) {
  const iq = new Float64Array(2 * n)
  for (let k = 0; k < n; k++) {
    const angle = (TAU * bin * k) / n + phase
    iq[2 * k] = amplitude * Math.cos(angle)
    iq[2 * k + 1] = amplitude * Math.sin(angle)
  }
  return iq
}

function peakIndex(x: Float64Array | Float32Array) {
  let index = 0
  for (let k = 1; k < x.length; k++) if (x[k] > x[index]) index = k
  return index
}

function integrated(p: Float64Array) {
  return (p.reduce((a, b) => a + b, 0) * fs) / p.length
}

describe('two-sided complex periodogram in power per Hz', () => {
  it.each(windows)('preserves weighted sample power, %s', (window) => {
    const n = 1024,
      start = 67
    const random = rng(2048)
    const iq = Float64Array.from({ length: 2 * (n + start) }, () => gaussian(random))
    const p = periodogram(n, fs, window)(iq, start)
    // Compute in the time domain using independently written periodic windows.
    let energy = 0,
      total = 0
    for (let k = 0; k < n; k++) {
      const sin2 = Math.sin((Math.PI * k) / n) ** 2
      const w =
        window === 'Hann'
          ? sin2
          : window === 'Hamming'
            ? 0.08 + 0.92 * sin2
            : window === 'Blackman'
              ? sin2 * (0.36 + 0.64 * sin2)
              : 1
      const j = 2 * (k + start)
      energy += w * w * (iq[j] ** 2 + iq[j + 1] ** 2)
      total += w * w
    }
    expect(Math.abs(integrated(p) - energy / total)).toBeLessThan(1e-11)
  })

  it.each([-512, -111, 0, 248, 511])('puts frequency bin %i at its signed baseband coordinate', (bin) => {
    const n = 1024
    const iq = carrier(n, bin, 2, 1.3)
    const p = periodogram(n, fs, 'Rectangular')(iq)
    expect(peakIndex(p)).toBe(n / 2 + bin)
    expect(integrated(p)).toBeCloseTo(4, 11)
    expect(p[n / 2 + bin]).toBeCloseTo(4 / (fs / n), 13)
    const atDoubleRate = periodogram(n, 2 * fs, 'Rectangular')(iq)
    expect(atDoubleRate[n / 2 + bin]).toBeCloseTo(p[n / 2 + bin] / 2, 13)
  })

  it('uses a periodic Hann window of equivalent noise bandwidth 1.5 bins', () => {
    const n = 1024,
      bin = 37,
      k = n / 2 + bin
    const p = periodogram(n, fs, 'Hann')(carrier(n, bin))
    expect(integrated(p)).toBeCloseTo(1, 11)
    expect(p[k]).toBeCloseTo(1 / ((1.5 * fs) / n), 13)
    expect(p[k - 1] / p[k]).toBeCloseTo(0.25, 11)
    expect(p[k + 1] / p[k]).toBeCloseTo(0.25, 11)
  })

  it('agrees with a direct complex DFT, including the phase sign', () => {
    const n = 64,
      random = rng(299)
    const x = Float64Array.from({ length: 2 * n }, () => gaussian(random))
    const p = periodogram(n, fs, 'Rectangular')(x)
    for (let k = 0; k < n; k++) {
      let i = 0,
        q = 0
      for (let j = 0; j < n; j++) {
        const a = (TAU * j * (k - n / 2)) / n
        i += x[2 * j] * Math.cos(a) + x[2 * j + 1] * Math.sin(a)
        q += x[2 * j + 1] * Math.cos(a) - x[2 * j] * Math.sin(a)
      }
      expect(Math.abs(p[k] - (i * i + q * q) / (n * fs))).toBeLessThan(1e-16)
    }
  })
})

describe('trace analysis', () => {
  it('averages in linear power and reports per-bin maxima in dB/Hz', () => {
    const c = preset(1)
    c.fs = fs
    c.n = 4096
    const r = simulate(c)
    const tone = carrier(512, -100, 1)
    r.recovered.fill(0)
    // A single occupied frame out of eight.
    r.recovered.set(tone, 3 * tone.length)
    const a = analyze(c, r, { ...defaultAnalysis, size: 512, window: 'Rectangular', averages: 8 })
    const k = 256 - 100
    expect(a.spectra.recovered.power[k]).toBeCloseTo(10 * Math.log10(512 / (8 * fs)), 4)
    expect(a.spectra.recovered.peak[k]).toBeCloseTo(10 * Math.log10(512 / fs), 4)
    expect(a.spectra.interference.power.every((x) => x === -Infinity)).toBe(true)
    expect(a.correlation.every((x) => Number.isNaN(x))).toBe(true)
  })

  it('resolves waterfall frequency, level and time order on the selected trace', () => {
    const c = preset(2)
    c.fs = fs
    c.n = 4096
    const r = simulate(c)
    for (let j = 0; j < 8; j++) r.tx.iq.set(carrier(512, -140 + 19 * j, j + 1), 1024 * j)
    const a = analyze(c, r, {
      ...defaultAnalysis,
      size: 1024,
      history: 8,
      waterfall: 'tx',
      window: 'Rectangular',
    })
    expect(a.width).toBe(512)
    expect(a.rows).toBe(8)
    for (let j = 0; j < a.rows; j++) {
      const row = a.waterfall.subarray(512 * j, 512 * (j + 1))
      const k = peakIndex(row)
      expect(k).toBe(256 - 140 + 19 * j)
      expect(row[k]).toBeCloseTo(10 * Math.log10(((j + 1) ** 2 * 512) / fs), 4)
    }
    expect(a.individual[0].power).toEqual(a.spectra.interference.power)
  })

  it('limits FFT length for a short burst and counts each pre-ADC component exactly once', () => {
    const c = preset(5)
    c.n = 1555
    const r = simulate(c)
    r.adc.fill(0)
    r.adc.set([-3, -3, 3, 1.5, -1.5])
    const a = analyze(c, r, { ...defaultAnalysis, size: 8192 })
    expect(a.size).toBe(1024)
    expect(a.histogram.reduce((a, b) => a + b, 0)).toBe(2 * c.n)
    expect(a.vmax).toBe(3)
    expect([0, 24, 48, 72, 95].map((k) => a.histogram[k])).toEqual([2, 1, 2 * c.n - 5, 1, 1])
  })
})

/** Independent, zero-extended complex inner product at a single lag. */
function directCorrelation(x: IQ, y: IQ, lag: number) {
  let re = 0,
    im = 0,
    ex = 0,
    ey = 0
  for (let i = 0; i < x.length; i += 2) {
    ex += x[i] ** 2 + x[i + 1] ** 2
    ey += y[i] ** 2 + y[i + 1] ** 2
    const j = i - 2 * lag
    if (j < 0 || j >= y.length) continue
    re += x[i] * y[j] + x[i + 1] * y[j + 1]
    im += x[i + 1] * y[j] - x[i] * y[j + 1]
  }
  return Math.hypot(re, im) / Math.sqrt(ex * ey)
}

describe('normalized linear cross-correlation', () => {
  it('matches direct products on a non-power-of-two capture, including both edges', () => {
    const c = preset(4)
    c.n = 1733
    const r = simulate(c)
    const { correlation } = analyze(c, r, defaultAnalysis)
    expect(correlation.length).toBe(2 * c.n - 1)
    for (const lag of [1 - c.n, -1065, -14, -1, 0, 1, 3, 8, 51, 767, c.n - 1]) {
      const expected = directCorrelation(r.received, r.reference, lag)
      expect(Math.abs(correlation[lag + c.n - 1] - expected)).toBeLessThan(1e-7)
    }
  })

  it.each([-1023, -21, 0, 59, 1023])('detects lag %i with no cyclic image or phase sensitivity', (lag) => {
    const c = preset(1)
    c.n = 1024
    const r = simulate(c)
    r.received.fill(0)
    r.reference.fill(0)
    r.received[2 * Math.max(lag, 0)] = 3
    r.reference[2 * Math.max(-lag, 0) + 1] = -2
    const { correlation } = analyze(c, r, defaultAnalysis)
    expect(peakIndex(correlation)).toBe(lag + c.n - 1)
    expect(correlation[lag + c.n - 1]).toBeCloseTo(1, 7)
    expect(correlation.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 7)
  })
})
