import { expect, it, vi } from 'vitest'
import { buildPlan, defaults, type Progress, type Request } from '../experiments/sweep'
import { preset } from '../simulation/presets'

it('pauses the sweep at a batch boundary then resumes each pending realization exactly once', async () => {
  const base = preset(2)
  base.n = 1024
  base.cancel.training = 512
  const plan = buildPlan(base, {
    ...defaults(base),
    min: 0,
    max: 2,
    step: 1,
    trials: 2,
    methods: ['None', 'Known'],
  })
  const updates: Progress[] = []
  let now = 0
  vi.useFakeTimers()
  const worker = {
    onmessage: (_event: { data: Request }) => {},
    setTimeout,
    clearTimeout,
    postMessage: (p: Progress) => updates.push(p),
  }
  vi.stubGlobal('self', worker)
  vi.spyOn(performance, 'now').mockImplementation(() => (now += 50))
  try {
    await import('../experiments/sweep.worker')
    worker.onmessage({ data: { type: 'start', plan } })
    worker.onmessage({ data: { type: 'pause' } })
    vi.runAllTimers()
    expect(updates.at(-1)?.paused).toBe(true)
    expect(updates.flatMap((x) => x.rows)).toHaveLength(1)
    worker.onmessage({ data: { type: 'resume' } })
    vi.runAllTimers()
    const rows = updates.flatMap((x) => x.rows)
    expect(rows).toHaveLength(plan.total)
    expect(new Set(rows.map((r) => [r.x, r.t, r.s].join('-'))).size).toBe(plan.total)
    expect(updates.at(-1)?.done).toBe(true)
    expect(updates.some((u) => u.error)).toBe(false)
  } finally {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})
