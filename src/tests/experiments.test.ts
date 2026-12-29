import { describe, expect, it } from 'vitest'
import {
  aggregate,
  axes,
  axisSettings,
  buildPlan,
  csv,
  defaults,
  realization,
  summarize,
  type Plan,
  type Row,
} from '../experiments/sweep'
import { draw, nearest } from '../experiments/plot'
import { simulate } from '../simulation/engine'
import { preset, source, validateConfig } from '../simulation/presets'

function small(index = 2) {
  const c = preset(index)
  c.n = 2048
  c.cancel.training = 512
  return c
}
function execute(plan: Plan): Row[] {
  return Array.from({ length: plan.total }, (_, i) => {
    const { x, t, s, c } = realization(plan, i)
    const { metrics } = simulate(c)
    return { x, t, s, metrics }
  })
}

describe('Parameter sweeps', () => {
  it('sets usable defaults on every lab preset and validates each sweep endpoint', () => {
    for (let index = 1; index <= 10; index++) {
      const c = small(index)
      const p = buildPlan(c, defaults(c))
      expect(p.total).toBeGreaterThan(1)
      validateConfig(realization(p, 0).c)
      validateConfig(realization(p, p.total - 1).c)
    }
    for (const axis of Object.keys(axes)) {
      const c = small(4)
      const p = buildPlan(c, { ...defaults(c), ...axisSettings(axis, c) })
      const first = realization(p, 0).c
      const last = realization(p, p.total - p.series.length * p.seeds.length).c
      expect(first).not.toEqual(last)
      validateConfig(first)
      validateConfig(last)
    }
  })
  it('compares algorithms on identical records with paired independent trial seeds', () => {
    const c = small()
    c.sources.push(source(2))
    const prev = structuredClone(c)
    const p = buildPlan(c, {
      ...defaults(c),
      trials: 2,
      seed: c.seed,
      min: -5,
      max: 0,
      step: 5,
      methods: ['None', 'Scalar'],
    })
    expect(p.total).toBe(8)
    const realizations = Array.from({ length: p.total }, (_, i) => realization(p, i).c)
    const [a, b, d, , e] = realizations
    expect(a.sources[0].seed).toBe(c.sources[0].seed)
    expect(a.seed).toBe(c.seed)
    expect(a.sources).toEqual(b.sources)
    expect(a.seed).not.toBe(d.seed)
    expect(a.sources[1].seed).not.toBe(d.sources[0].seed)
    expect(a.sources[1]).toEqual(e.sources[1])
    expect(a.sources[0].jsr).not.toBe(e.sources[0].jsr)
    const first = simulate(a)
    const second = simulate(b)
    expect(first.received).toEqual(second.received)
    expect(first.noise).toEqual(simulate(e).noise)
    expect(c).toEqual(prev)
  })
  it('replays JSON plans and reproduces trial-level CSV exactly, excluding runtime', () => {
    const c = small()
    const s = { ...defaults(c), trials: 2, seeds: '42, 1234', min: 0, max: 5, step: 5 }
    const p = buildPlan(c, s),
      q = buildPlan(validateConfig(JSON.parse(JSON.stringify(c))), JSON.parse(JSON.stringify(s)))
    const first = execute(p)
    const output = csv(p, first, 'ber')
    expect(output).toBe(csv(q, execute(q), 'ber'))
    const lines = output.trim().split('\r\n')
    expect(lines.length).toBe(p.total + 1)
    expect(lines[0]).toContain('source_1_seed')
    expect(lines[0]).not.toContain('processing')
    expect(lines[1]).toContain(',42,')
    expect(lines.at(-1)).toContain(',1234,')
    const summary = aggregate(p, first, 'ber')
    expect(summary[0][0].n).toBe(2)
    expect(summary[0][0].mean).toBe((first[0].metrics.ber + first[p.series.length].metrics.ber) / 2)
  })
  it('measures the analytic known-reference phase error response, including the zero residual case', () => {
    const c = small(3)
    const p = buildPlan(c, { ...defaults(c), methods: ['Known'], min: 0, max: 1, step: 0.1, trials: 1 })
    expect(p.values).toHaveLength(11)
    expect(p.values.at(-1)).toBe(1)
    for (const { x, metrics } of execute(p)) {
      const theta = (p.values[x] * Math.PI) / 180
      if (!theta) expect(metrics.depth).toBe(Infinity)
      else expect(metrics.depth).toBeCloseTo(-20 * Math.log10(2 * Math.sin(theta / 2)), 9)
    }
  })
  it('changes actual ADC resolution and cancellation placement', () => {
    const c = small(5)
    const p = buildPlan(c, {
      ...defaults(c),
      ...axisSettings('hardware', c),
      trials: 1,
      methods: ['Known'],
      compareStages: true,
    })
    expect(p.values).toEqual([0, 8, 12, 16])
    const data = execute(p)
    expect(data[0].metrics.clipped).toBe(0)
    expect(data[1].metrics.clipped).toBe(0)
    expect(data[2].metrics.clipped).toBe(0)
    expect(data[3].metrics.clipped).toBeGreaterThan(0)
    expect(data[2].metrics.ber).toBeLessThan(data[3].metrics.ber)
  })
  it('rejects invalid, ambiguous and oversized plans', () => {
    const c = small()
    const d = defaults(c)
    for (const bad of [
      { step: 0 },
      { step: -1 },
      { step: 0.00001 },
      { trials: 0 },
      { trials: 1.5 },
      { seed: 2 ** 32 },
      { trials: 2, seeds: '1,1' },
      { seeds: '1000' },
      { axis: 'unknown' },
      { axis: 'hardware', step: 1.5 },
      { sourceId: 9 },
      { methods: [] },
      { trials: 1000, max: 40, step: 2 },
    ]) {
      expect(() => buildPlan(c, { ...d, ...bad })).toThrow()
    }
  })
  it('reports a two-sided, pointwise Student t interval and preserves missed convergence', () => {
    const result = summarize([1, 2, 3, 4, 5, NaN], 'convergence')
    expect(result.n).toBe(5)
    expect(result.total).toBe(6)
    expect(result.mean).toBe(3)
    expect(result.low).toBeCloseTo(1.03676, 3)
    expect(result.high).toBeCloseTo(4.96324, 3)
    expect(summarize([0, 0, 0], 'ber').low).toBeNaN()
    expect(summarize([1, 0], 'ber').high).toBe(1)
    expect(summarize([NaN], 'evm').mean).toBeNaN()
    expect(summarize([Infinity, 12], 'depth').mean).toBe(Infinity)
  })
  it('plots exact zero BER and infinite depth without creating positive floors or invalid pixels', () => {
    const base = small()
    const plan = buildPlan(base, { ...defaults(base), methods: ['Known'], min: 0, max: 0 })
    const labels: string[] = [],
      coordinates: number[] = []
    const points = (...v: number[]) => coordinates.push(...v)
    const ctx = {
      setTransform() {},
      setLineDash() {},
      beginPath() {},
      stroke() {},
      fill() {},
      fillRect: points,
      moveTo: points,
      lineTo: points,
      arc: points,
      rect: points,
      measureText: () => ({ width: 10 }),
      fillText: (s: string, x: number, y: number) => {
        labels.push(s)
        points(x, y)
      },
    }
    const canvas = { getContext: () => ctx } as unknown as HTMLCanvasElement
    for (const metric of ['ber', 'depth'] as const) {
      const grid = [[summarize([metric === 'ber' ? 0 : Infinity], metric)]]
      draw(
        canvas,
        900,
        380,
        { plan, metric, grid, log: metric === 'ber', ci: true, hidden: [], cursor: 0, pinned: false },
        true,
      )
    }
    expect(labels).toContain('0')
    expect(labels).toContain('+∞')
    expect(labels).not.toContain('No defined observations')
    expect(coordinates.every(Number.isFinite)).toBe(true)
  })
  it('keeps the plot cursor in range for one, many or categorical points', () => {
    expect(nearest(902, 1200, 1)).toBe(0)
    expect(nearest(902, -1, 4)).toBe(0)
    expect(nearest(902, 476, 9)).toBe(4)
    expect(nearest(902, 910, 4)).toBe(3)
  })
})
