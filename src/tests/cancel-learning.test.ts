import { describe, expect, test } from 'vitest'
import { labs, lessons } from '../learn/cancellation'
import { defaults, toConfig } from '../learn/cancellation/model'
import { read } from '../learn/cancellation/reading'
import type { Values } from '../learn/types'
import { simulate } from '../simulation/engine'

const [lab] = labs
const solutions = Object.fromEntries(lessons.map((l) => [l.slug, l.challenge.solution]))

describe('Interference Lab exercises', () => {
  test('each challenge has a documented solution', () => {
    expect(new Set(Object.keys(solutions)).size).toBe(10)
    expect(lab.id).toBe('interference')
  })
  for (const { title, slug, demo, challenge } of lessons) {
    test(title + ' starts unsolved and can be solved from its visible controls', () => {
      const initial = { ...defaults, ...demo.setup }
      const start = lab.run(initial)
      expect(challenge.verify(initial, start)).toBe(false)
      for (const [key, value] of Object.entries(solutions[slug])) {
        expect(demo.keys).toContain(key)
        const c = lab.controls.find((x) => x.key === key)!
        // Fields such as Step size appear once NLMS has been selected.
        expect(c.when?.({ ...initial, ...solutions[slug] }) ?? true).toBe(true)
        expect(value).toBeGreaterThanOrEqual(c.min)
        expect(value).toBeLessThanOrEqual(c.max)
        const increments = (value - c.min) / c.step
        expect(increments).toBeCloseTo(Math.round(increments), 8)
      }
      const chosen = { ...initial, ...solutions[slug] }
      const view = lab.run(chosen)
      expect(challenge.verify(chosen, view)).toBe(true)
      const readings = demo.readings.map((i) => view.readings[i])
      const charts = demo.charts.map((i) => view.charts[i])
      // All measurements used to grade a challenge have to be visible in it.
      expect(challenge.verify(chosen, { charts, readings })).toBe(true)
      for (const chart of charts)
        for (const series of chart.series) {
          expect(series.y.length).toBeGreaterThan(0)
          if (series.x) expect(series.x.length).toBe(series.y.length)
          expect(Array.from(series.y).every(Number.isFinite)).toBe(true)
        }
    })
  }
})

describe('Worked examples agree with the simulation', () => {
  test('the handoff reproduces the same data and independent QPSK spacing', () => {
    const v = { ...defaults, source: 1, jsr: 10, method: 0, offset: 125 }
    const c = lab.toConfig!(v)
    expect(c.sources[0].offset).toBe(125000)
    const result = simulate(c)
    const view = lab.run(v)
    expect(read(view, 'Input errors')).toBe(545)
    expect(read(view, 'Input errors')).toBeCloseTo(result.metrics.berBefore * result.tx.bits.length, 8)
    expect(view.charts[1].series[0].x?.[0]).toBe(result.before.symbols[0])
    expect(view.charts[1].series[0].y[0]).toBe(result.before.symbols[1])
  })
  test('residual power follows the distance between the two arrows', () => {
    const view = lab.run({ jsr: 30, phase: 5 })
    const ref = view.charts[4].series[1]
    const fraction = (1 - ref.x![0]) ** 2 + ref.y[0] ** 2
    expect(fraction).toBeCloseTo(4 * Math.sin((5 * Math.PI) / 360) ** 2, 10)
    expect(read(view, 'Depth')).toBeCloseTo(-10 * Math.log10(fraction), 1)
    expect(read(view, 'Residual gap')).toBeCloseTo(8.8, 1)
    expect(read(lab.run({ jsr: 30, phase: -5 }), 'Depth')).toBe(read(view, 'Depth'))
  })
  test('one-sample shift places the first I sign change at 16 then 17', () => {
    const view = lab.run({ jsr: 20, timing: 1 })
    for (const [k, s] of view.charts[8].series.entries()) {
      expect(Array.from(s.y).findIndex((y) => y < 0)).toBe(16 + k)
    }
    expect(read(view, 'Depth')).toBeCloseTo(6, 0)
  })
  test('independent reference noise cannot explain the interferer', () => {
    const base = { source: 2, method: 2, refNoise: 1 }
    const matching = lab.run({ ...base, refSnr: 0 })
    const independent = lab.run({ ...base, seedError: 1, refSnr: 60 })
    expect(read(matching, 'Fit magnitude')).toBeCloseTo(0.5, 2)
    expect(read(matching, 'Depth')).toBeCloseTo(3, 1)
    expect(read(independent, 'Correlation')).toBeLessThan(0.02)
    expect(read(independent, 'Depth')).toBeCloseTo(0, 1)
  })
  test('faster adaptation can reach the early target yet make more mistakes', () => {
    const setup = { method: 4, length: 1, drift: 50 }
    const slow = lab.run({ ...setup, rate: 0.02 })
    const fast = lab.run({ ...setup, rate: 0.1 })
    expect(read(slow, 'First 10 dB') - read(fast, 'First 10 dB')).toBeCloseTo(0.171, 3)
    expect([read(slow, 'Wrong bits'), read(fast, 'Wrong bits')]).toEqual([11, 148])
  })
  test('changing ADC location changes the voltage that reaches the converter', () => {
    const base = { jsr: 24, chipRate: 1, bits: 2 }
    const pre = lab.run({ ...base, stage: 1 }),
      post = lab.run({ ...base, stage: 0 })
    expect(read(pre, 'Clipped')).toBe(0)
    expect(read(post, 'Clipped')).toBe(100)
    expect(read(post, 'Peak input')).toBeCloseTo(4.09, 2)
    expect(toConfig({ ...base, stage: 1 }).cancel.stage).toBe('Pre-ADC')
    expect(post.charts[7].series[2].y[0]).toBeGreaterThan(1)
    expect(post.charts[7].series[3].y[0]).toBeCloseTo(1 - 1 / 256, 8)
  })
})
