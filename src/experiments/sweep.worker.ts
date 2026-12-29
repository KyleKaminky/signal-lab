import { simulate } from '../simulation/engine'
import { realization, type Plan, type Progress, type Request, type Row } from './sweep'

let plan: Plan
let count = 0
let paused = false
let scheduled: number | undefined
const publish = (progress: Progress) => self.postMessage(progress)

function batch() {
  if (paused || count >= plan.total) return
  const rows: Row[] = []
  const notes = new Set<string>()
  const start = performance.now()
  try {
    do {
      const { x, t, s, c } = realization(plan, count)
      const { metrics, warnings } = simulate(c)
      for (const warning of warnings) notes.add(warning)
      rows.push({ x, t, s, metrics })
      count++
    } while (count < plan.total && performance.now() - start < 45)
    const done = count === plan.total
    publish({ rows, done, warnings: [...notes] })
    if (!done) scheduled = self.setTimeout(batch, 0)
  } catch (e) {
    publish({ rows, done: true, error: e instanceof Error ? e.message : String(e) })
  }
}
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if (data.type === 'start') {
    plan = data.plan
    batch()
  } else if (data.type === 'pause') {
    paused = true
    self.clearTimeout(scheduled)
    publish({ paused: true, done: false, rows: [] })
  } else if (paused) {
    paused = false
    batch()
  }
}
