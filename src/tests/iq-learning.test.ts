import { describe, expect, it } from 'vitest'
import { labs, lessons } from '../learn/iq'
import type { Lab, Values } from '../learn/types'

const [iq, modulation] = labs
const defaults = (lab: Lab): Values => Object.fromEntries(lab.controls.map((c) => [c.key, c.initial]))
const run = (lab: Lab, patch: Values = {}) => lab.run({ ...defaults(lab), ...patch })
const summary = (lab: Lab, patch: Values = {}) =>
  Object.fromEntries(run(lab, patch).readings.map((r) => [r.label, r.value]))

describe('IQ and modulation exercises', () => {
  const solutions = Object.fromEntries(lessons.map((l) => [l.slug, l.challenge.solution]))
  it('covers all ten lessons', () => expect(new Set(Object.keys(solutions)).size).toBe(10))
  for (const { slug, lab: id, demo, challenge } of lessons) {
    it(slug + ' requires a change and is solvable using only visible controls', () => {
      const lab = labs.find((l) => l.id === id)!
      const v = { ...defaults(lab), ...demo.setup }
      const start = lab.run(v)
      expect(challenge.verify(v, start)).toBe(false)
      for (const i of demo.charts) expect(start.charts[i]?.series.length).toBeGreaterThan(0)
      for (const i of demo.readings) expect(start.readings[i]?.value).toBeTruthy()
      for (const [key, target] of Object.entries(solutions[slug])) {
        expect(demo.keys).toContain(key)
        const control = lab.controls.find((c) => c.key === key)!
        expect(control.when?.(v) ?? true).toBe(true)
        expect(target).toBeGreaterThanOrEqual(control.min)
        expect(target).toBeLessThanOrEqual(control.max)
        const steps = (target - control.min) / control.step
        expect(steps).toBeCloseTo(Math.round(steps))
        v[key] = target
      }
      expect(challenge.verify(v, lab.run(v))).toBe(true)
    })
  }
})

describe('IQ Lab', () => {
  it('shows both angle conventions in the time samples and vector', () => {
    for (const sign of [-1, 1]) {
      const { charts } = run(iq, { cursor: 32, tone: sign })
      const arrow = charts[0].series.find((s) => s.style === 'vector')!
      expect(arrow.x![1]).toBeCloseTo(0, 12)
      expect(arrow.y[1]).toBeCloseTo(sign, 12)
      expect(charts[1].series[1].y[32]).toBe(arrow.y[1])
      expect(charts[1].marker?.x).toBe(32)
    }
  })
  it('keeps one IQ line or two half-height cosine lines, including a special case at DC', () => {
    const spec = (tone: number, projection: number) => run(iq, { tone, projection }).charts[2].series[0]
    const magnitude = (tone: number, projection: number, f: number) => {
      const p = spec(tone, projection)
      return p.y[f - p.x0!]
    }
    expect(magnitude(-3, 0, -3)).toBeCloseTo(1, 12)
    expect(magnitude(-3, 0, +3)).toBeCloseTo(0, 12)
    expect(magnitude(-3, 1, -3)).toBeCloseTo(0.5, 12)
    expect(magnitude(-3, 1, +3)).toBeCloseTo(0.5, 12)
    expect(magnitude(0, 1, 0)).toBeCloseTo(1, 12)
  })
  it('subtracts both the reference angle and the reference frequency', () => {
    const result = summary(iq, { tone: 6, tune: 7, phase: 30, reference: 15, cursor: 32 })
    expect(result.Angle).toBe('-75°')
    expect(result.Output).toBe('-1 Hz')
    expect(result.Length).toBe('1.000')
  })
})

describe('Modulation Lab', () => {
  it('groups identical payload bits into the labels used in the two constellation lessons', () => {
    const stream = (format: number, length: number) =>
      Array.from(
        { length },
        (_, i) => summary(modulation, { format, noise: 0, position: i + 1 })['Sent bits'],
      )
    expect(stream(0, 8).join('')).toEqual('00011110')
    expect(stream(1, 4)).toEqual(['00', '01', '11', '10'])
  })
  it('counts real errors reproducibly, including the two trials and the single-bit example', () => {
    const noisy = summary(modulation, { level: 4, position: 12 })
    expect(noisy).toMatchObject({
      'Sent bits': '01',
      'Decoded bits': '00',
      'Bit errors': '107',
      BER: '5.225%',
    })
    expect(summary(modulation, { level: 4, seed: 75 })['Bit errors']).toBe('121')
    expect(summary(modulation, { level: 10 })['Bit errors']).toBe('4')
    expect(summary(modulation, { level: 4, position: 12 })).toEqual(noisy)
    expect(summary(modulation, { level: 20, format: 3 })['Bit errors']).toBe('48')
  })
  it('reproduces the quarter-turn ambiguity without using detected symbols to estimate EVM', () => {
    const angle = (rotation: number) => summary(modulation, { noise: 0, rotation })
    expect(angle(30)).toMatchObject({ BER: '0.000%', 'RMS EVM': '51.76%' })
    expect(angle(90)).toMatchObject({ BER: '50.000%', 'RMS EVM': '141.42%' })
    expect(angle(180)).toMatchObject({ BER: '100.000%', 'RMS EVM': '200.00%' })
  })
  it('keeps nearest-neighbor distances normalized as QAM order changes', () => {
    for (const [format, distance] of [2, Math.SQRT2, 2 / Math.sqrt(10), 2 / Math.sqrt(42)].entries()) {
      expect(summary(modulation, { format })['Closest spacing']).toBe(distance.toFixed(3))
    }
  })
  it('holds energy per symbol over noise density fixed as the sample rate changes', () => {
    for (const sps of [4, 8, 16]) {
      const evm = parseFloat(summary(modulation, { sps, level: 20 })['RMS EVM'])
      expect(evm).toBeGreaterThan(9)
      expect(evm).toBeLessThan(11)
    }
  })
  it('suppresses sidelobes between +1 and +2 kHz while preserving the noiseless symbols', () => {
    const sideband = (pulse: number) => {
      const { charts, readings } = run(modulation, { noise: 0, pulse })
      expect(readings.find((r) => r.label === 'Bit errors')?.value).toBe('0')
      const p = charts[3].series[0]
      return Array.from(p.y).reduce((sum, y, k) => {
        const f = p.x0! + k * p.dx!
        return f >= 1 && f <= 2 ? sum + 10 ** (y / 10) : sum
      }, 0)
    }
    expect(sideband(1)).toBeLessThan(0.01 * sideband(0))
  })
})
