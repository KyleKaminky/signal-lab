import { describe, it, expect } from 'vitest'
import { labs, lessons } from '../learn/radio'
import type { Lab, Values, Series } from '../learn/types'

function setup(lab: Lab, overrides: Values = {}): Values {
  return { ...Object.fromEntries(lab.controls.map((c) => [c.key, c.initial])), ...overrides }
}

const [signal, fourier] = labs
const scope = (v: Values) => signal.run(setup(signal, v))
const spectrum = (v: Values) => fourier.run(setup(fourier, v))

describe('Radio signals exercises', () => {
  const solutions = Object.fromEntries(lessons.map((l) => [l.slug, l.challenge.solution]))
  it.each(lessons)('$title starts unsolved and can be solved with just the visible controls', (lesson) => {
    const lab = labs.find((l) => l.id === lesson.lab)!
    const { demo, challenge } = lesson
    const start = setup(lab, demo.setup)
    const view = lab.run(start)
    expect(challenge.verify(start, view)).toBe(false)
    for (const i of demo.charts) expect(view.charts[i].series.length).toBeGreaterThan(0)
    for (const i of demo.readings) expect(view.readings[i].value).toBeTruthy()
    for (const key of demo.keys) expect(lab.controls.some((c) => c.key === key)).toBe(true)
    const solution = solutions[lesson.slug]
    for (const [key, value] of Object.entries(solution)) {
      expect(demo.keys).toContain(key)
      const control = lab.controls.find((c) => c.key === key)!
      expect(value).toBeGreaterThanOrEqual(control.min)
      expect(value).toBeLessThanOrEqual(control.max)
      const stepIndex = (value - control.min) / control.step
      expect(stepIndex).toBeCloseTo(Math.round(stepIndex), 9)
    }
    const end = { ...start, ...solution }
    expect(challenge.verify(end, lab.run(end))).toBe(true)
  })
  it.each(labs)('$title produces finite traces for all presets and lesson examples', (lab) => {
    const scenarios = lessons
      .filter((l) => l.lab === lab.id)
      .flatMap((l) => [
        l.demo.setup,
        ...[...(l.demo.compare ?? []), ...l.sections.flatMap((s) => (s.example ? [s.example] : []))].map(
          (s) => ({ ...l.demo.setup, ...s.values }),
        ),
      ])
    for (const patch of [...lab.presets.map((p) => p.values), ...scenarios]) {
      const full = setup(lab)
      for (const key of Object.keys(patch)) expect(Object.hasOwn(full, key)).toBe(true)
      const view = lab.run({ ...full, ...patch })
      for (const chart of view.charts)
        for (const series of chart.series) {
          expect(series.y.length).toBeGreaterThan(0)
          expect(Array.from(series.y).every(Number.isFinite)).toBe(true)
        }
    }
  })
})
describe('Signal Playground measurements', () => {
  it('starts with four cycles and the expected peak-to-peak swing', () => {
    const view = scope({ second: 0 })
    const y = Array.from(view.charts[0].series[0].y)
    expect(Math.max(...y) - Math.min(...y)).toBeCloseTo(3, 10)
    expect(y.filter((s, i) => s > 0 && y[i - 1] <= 0).length).toBe(4)
    expect(view.readings[0].value).toBe('1.250 ms')
  })
  it('measures the peak of a quadrature pair, the lead and the opposition null', () => {
    const v = { frequency: 1000, amplitude: 1, second: 1, shift: 90 }
    const view = scope(v)
    expect(view.readings[4].value).toBe('250.0 µs')
    expect(view.readings[5].value).toBe('1.414 V')
    expect(Array.from(scope({ ...v, shift: 180 }).charts[2].series[0].y).every((y) => y === 0)).toBe(true)
  })
  it('integrates 1 V and 2 V peak sines over a 50 ohm load', () => {
    const view = scope({ frequency: 1000, amplitude: 1, second: 0 })
    expect(view.readings[6].value).toBe('0.707 V')
    expect(view.readings[7].value).toBe('10.000 mW')
    const doubled = scope({ frequency: 1000, amplitude: 2, second: 0 })
    expect(doubled.readings[7].value).toBe('40.000 mW')
    expect(doubled.readings[8].value).toBe('16.02 dBm')
  })
})

describe('Fourier Lab measurements', () => {
  it('samples the 3 kHz and 1 kHz cosines identically at 4,000 samples/s', () => {
    const view = spectrum({ tone: 3000, rate: 4000, amount: 0 })
    const samples = Array.from(view.charts[0].series[2].y)
    samples.forEach((sample, i) => expect(sample).toBeCloseTo(Math.cos((2 * Math.PI * i) / 4), 10))
    expect(view.readings[3].value).toBe('1000 Hz')
    expect(view.readings[2].value).toBe('250.0 µs')
    expect(spectrum({ tone: 3000, rate: 8000, amount: 0 }).charts[0].series).toHaveLength(2)
  })
  it('captures silence at Nyquist when every sample lands on a zero crossing', () => {
    const view = spectrum({ tone: 3000, rate: 6000, phaseA: -90, amount: 0, length: 5 })
    expect(Array.from(view.charts[5].series[0].y).every((y) => y === 0)).toBe(true)
    expect(view.readings[3].value).toBe('—')
    expect(view.readings[4].value).toBe('0.000 V')
    expect(view.charts[4].note).toBeTruthy()
  })
  it('reverses the phase of the folded copy for a negative frequency alias', () => {
    const view = spectrum({ tone: 3000, rate: 4000, phaseA: -45, amount: 0 })
    const [, alias, dots] = view.charts[0].series
    Array.from(dots.y).forEach((value, i) => expect(alias.y[i * 32]).toBeCloseTo(value, 10))
  })
  it('recovers the coherent amplitudes through all window gains and padding factors', () => {
    for (let window = 0; window <= 3; window++)
      for (let pad = 0; pad <= 3; pad++) {
        const s = spectrum({ window, pad }).charts[1].series[0]
        expect(s.y[16 * 2 ** pad]).toBeCloseTo(1, 10)
        expect(s.y[40 * 2 ** pad]).toBeCloseTo(0.5, 10)
      }
  })
  it('does not double DC and Nyquist amplitudes', () => {
    const s = spectrum({ tone: 4000, other: 2000, rate: 4000 }).charts[1].series[0]
    expect(s.y[0]).toBeCloseTo(1, 10)
    expect(s.y[64]).toBeCloseTo(0.5, 10)
  })
  it('resolves the 40 Hz pair after more acquisition time at identical FFT spacing', () => {
    const pair = { tone: 1000, other: 1040, amount: 1 }
    const short = spectrum({ ...pair, length: 0, pad: 3 }).charts[2].series[0]
    const long = spectrum({ ...pair, length: 3, pad: 0 }).charts[2].series[0]
    const peaks = (s: Series) =>
      Array.from(s.y).flatMap((y, i) => {
        const hz = s.x0! + s.dx! * i
        return hz > 950 && hz < 1100 && y > s.y[i + 1] && y > s.y[i - 1] ? [hz] : []
      })
    expect(short.dx).toEqual(long.dx)
    expect(peaks(short)).toHaveLength(1)
    expect(peaks(long)).toEqual([1000, 1046.875])
  })
  it('reproduces measured distant bin levels of the off-grid tone', () => {
    const values = [0, 1, 2, 3].map((window) => spectrum({ window, tone: 1030, amount: 0 }).readings[8].value)
    expect(values).toEqual(['-18.6 dB', '-47.3 dB', '-39.9 dB', '-58.5 dB'])
  })
  it('repeats noise for equal random seeds and varies it for different seeds', () => {
    const noisy = (seed: number) => spectrum({ seed, noise: 0.05 }).charts[5].series[0].y
    expect(noisy(5)).toEqual(noisy(5))
    expect(noisy(5)).not.toEqual(noisy(6))
  })
})
