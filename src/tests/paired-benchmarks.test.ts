import { expect, it } from 'vitest'
import { aggregate, buildPlan, defaults, realization, type Row } from '../experiments/sweep'
import { simulate } from '../simulation/engine'
import { preset } from '../simulation/presets'

/** Regenerate the reference observations in docs/experiments.md.
 * VITE_SWEEP_REPORT=1 npm test -- src/tests/paired-benchmarks.test.ts --reporter=verbose
 */
it('reproduces the expected performance ordering on five paired seeds', { timeout: 60_000 }, () => {
  const observations: {
    preset: number
    axis: string
    value: number
    method: string
    ber: number
    evm: number
    depth: number
    clipped: number
  }[] = []
  for (const [index, points] of [
    [2, [30]],
    [3, [0.1, 1, 5, 10]],
    [4, [-4]],
    [5, [24]],
    [6, [0, 1]],
    [10, [0, 8, 12, 16]],
  ] as const) {
    const base = preset(index)
    const d = defaults(base)
    const p = buildPlan(
      base,
      index === 10
        ? d
        : { ...d, min: Math.min(...points), max: Math.max(...points), step: index === 3 ? 0.1 : 1 },
    )
    const rows: Row[] = []
    for (let i = 0; i < p.total; i++) {
      const { x, s, t, c } = realization(p, i)
      if (!points.some((v) => v === p.values[x])) continue
      rows.push({ x, s, t, metrics: simulate(c).metrics })
    }
    for (const value of points) {
      const x = p.values.indexOf(value)
      for (let s = 0; s < p.series.length; s++) {
        const mean = (key: 'ber' | 'evm' | 'depth' | 'clipped') => aggregate(p, rows, key)[s][x].mean
        observations.push({
          preset: index,
          axis: d.axis,
          value,
          method: p.series[s].label,
          ber: mean('ber'),
          evm: mean('evm'),
          depth: mean('depth'),
          clipped: mean('clipped'),
        })
      }
    }
  }
  if (import.meta.env.VITE_SWEEP_REPORT === '1') console.table(observations)
  const result = (preset: number, value: number, method: string) =>
    observations.find((r) => r.preset === preset && r.value === value && r.method === method)!
  expect(result(2, 30, 'Known').ber).toBeLessThan(result(2, 30, 'None').ber)
  for (const deg of [0.1, 1, 5, 10]) {
    const predicted = -20 * Math.log10(2 * Math.sin((deg * Math.PI) / 360))
    expect(result(3, deg, 'Known').depth).toBeCloseTo(predicted, 8)
  }
  expect(result(4, -4, 'LS FIR').ber).toBeLessThan(result(4, -4, 'Scalar').ber)
  expect(result(4, -4, 'NLMS').depth).toBeGreaterThan(result(4, -4, 'Scalar').depth)
  expect(result(5, 24, 'Known · Pre-ADC').clipped).toBeLessThan(result(5, 24, 'Known · Post-ADC').clipped)
  expect(result(5, 24, 'Known · Pre-ADC').ber).toBeLessThan(result(5, 24, 'Known · Post-ADC').ber)
  expect(result(6, 0, 'Scalar').depth).toBeGreaterThan(result(6, 1, 'Scalar').depth)
  expect(result(10, 8, 'Known').evm).toBeGreaterThan(result(10, 12, 'Known').evm)
  expect(result(10, 12, 'Known').evm).toBeGreaterThan(result(10, 16, 'Known').evm)
})
