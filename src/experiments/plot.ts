import { axes, numberText, outputs, valueText, type Metric, type Plan, type Stat } from './sweep'

const colors = [
  '#62dce9',
  '#ff895f',
  '#65e2a3',
  '#eac66a',
  '#ad91ff',
  '#589fff',
  '#f58ec1',
  '#a6da70',
  '#e7a4ff',
  '#8dc8fb',
  '#cbced9',
  '#fd626d',
]
export function keyStyle(plan: Plan, s: number) {
  const paired = plan.settings.compareStages
  return { color: colors[paired ? Math.floor(s / 2) : s], dashed: paired && s % 2 === 1 }
}

type Plot = {
  plan: Plan
  grid: Stat[][]
  hidden: number[]
  metric: Metric
  log: boolean
  ci: boolean
  cursor: number
  pinned: boolean
}
const margin = { left: 76, right: 26, top: 34, bottom: 51 }
const label = (name: string, unit: string) => name + (unit ? '  [' + unit + ']' : '')
export function nearest(width: number, offset: number, count: number) {
  const ratio = (offset - margin.left) / (width - margin.left - margin.right)
  return Math.max(0, Math.min(count - 1, Math.round(ratio * (count - 1))))
}
export function draw(canvas: HTMLCanvasElement, w: number, h: number, plot: Plot, exporting = false) {
  if (w < 160 || h < 120) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { plan, grid, hidden, metric, log, ci, cursor, pinned } = plot
  const { axis } = plan.settings
  const shown = plan.series.map((_, i) => i).filter((i) => !hidden.includes(i))
  const dpr = exporting ? 2 : Math.min(3, devicePixelRatio || 1)
  const cols = Math.max(1, Math.floor((w - 30) / 198))
  const legend = exporting ? Math.ceil(shown.length / cols) * 22 + 42 : 0
  if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr)
  if (canvas.height !== Math.round((h + legend) * dpr)) canvas.height = Math.round((h + legend) * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#10141a'
  ctx.fillRect(0, 0, w, h + legend)
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace'
  ctx.textBaseline = 'middle'
  const left = margin.left,
    right = w - margin.right,
    top = margin.top,
    bottom = h - margin.bottom
  const drawLine = (x0: number, y0: number, x1: number, y1: number, color: string, width = 1) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.stroke()
  }
  const drawText = (
    text: string,
    x: number,
    y: number,
    color = '#98a6ba',
    align: CanvasTextAlign = 'left',
  ) => {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(text, x, y)
  }

  let lo = Infinity,
    hi = -Infinity,
    zero = false,
    plus = false,
    minus = false
  const include = (value: number) => {
    if (value === -Infinity) minus = true
    else if (value === Infinity) plus = true
    else if (log && value === 0) zero = true
    else if (Number.isFinite(value) && (!log || value > 0)) {
      lo = Math.min(lo, value)
      hi = Math.max(hi, value)
    }
  }
  for (const s of shown)
    for (const stat of grid[s]) {
      include(stat.mean)
      if (ci) {
        include(stat.low)
        include(stat.high)
      }
    }
  const hasFinite = lo !== Infinity
  const valid = hasFinite || plus || minus || zero
  if (!hasFinite) {
    lo = log ? 0.001 : 0
    hi = 1
  }

  const extra = Math.min(25, (bottom - top) / 5)
  const yMin = bottom - (zero || minus ? extra : 0)
  const yMax = top + (plus ? extra : 0)
  const nTicks = Math.max(2, Math.floor((yMin - yMax) / 44))
  let min: number, max: number, step: number
  const bounded = metric === 'ber' || metric === 'berBefore' || metric === 'correlation'
  if (log) {
    max = Math.min(0, Math.ceil(Math.log10(hi)))
    min = Math.min(max - 1, Math.floor(Math.log10(lo)))
    step = Math.max(1, Math.ceil((max - min) / nTicks))
    min = max - step * Math.ceil((max - min) / step)
  } else {
    const pad = Math.max(hi - lo, Math.abs(lo) * 0.02, Math.abs(hi) * 0.02, 1e-9) * 0.075
    const low = bounded ? Math.max(0, lo - pad) : lo - pad,
      high = bounded ? Math.min(1, hi + pad) : hi + pad
    const span = (high - low) / nTicks
    const order = 10 ** Math.floor(Math.log10(span))
    step = ([1, 2, 2.5, 5, 10].find((a) => a * order >= span) ?? 10) * order
    min = Math.floor(low / step) * step
    max = Math.ceil(high / step) * step
  }
  const y = (value: number) => {
    if (!hasFinite && !(plus && minus)) return (top + bottom) / 2
    if (value === Infinity) return top
    if (value === -Infinity || (log && value === 0)) return bottom
    const v = log ? Math.log10(value) : value
    return yMin + ((yMax - yMin) * (v - min)) / (max - min)
  }
  const x = (i: number) =>
    left + (right - left) * (plan.values.length === 1 ? 0.5 : i / (plan.values.length - 1))
  const gridLine = (v: number, tick: string, special = false) => {
    const cy = y(v)
    if (special) ctx.setLineDash([4, 4])
    drawLine(left, cy, right, cy, '#2b3542')
    ctx.setLineDash([])
    drawText(tick, left - 9, cy, special ? '#c3d1e0' : '#98a6ba', 'right')
  }
  for (let i = 0; hasFinite && i <= Math.min(100, Math.round((max - min) / step)); i++) {
    const v = min + i * step
    if (log) gridLine(10 ** v, '1e' + v)
    else gridLine(v, Math.abs(v) < step * 1e-8 ? '0' : numberText(v))
  }
  if (plus) gridLine(Infinity, '+∞', true)
  if (minus) gridLine(-Infinity, '−∞', true)
  if (zero) gridLine(0, '0', true)

  const tickStep = Math.max(1, Math.ceil((80 * (plan.values.length - 1)) / (right - left)))
  for (let i = 0; i < plan.values.length; i++) {
    const last = plan.values.length - 1
    if (i !== last && (i % tickStep !== 0 || (i > 0 && last - i < tickStep))) continue
    const tick = valueText(axis, plan.values[i])
    drawLine(x(i), top, x(i), bottom, '#29323d')
    const cx = Math.min(w - 4 - ctx.measureText(tick).width / 2, x(i))
    drawText(tick, cx, bottom + 16, '#98a6ba', 'center')
  }
  drawText(label(axes[axis].name, axes[axis].unit), (left + right) / 2, h - 12, '#c1ccda', 'center')
  drawText(label(outputs[metric][0], outputs[metric][1]), 16, 16, '#c9d4e1')
  drawText(log ? 'LOG₁₀' : 'LINEAR', right, 16, '#96a5b8', 'right')

  for (const s of shown) {
    const { color, dashed } = keyStyle(plan, s)
    const series = grid[s]
    if (ci) {
      for (const [i, stat] of series.entries()) {
        if (!Number.isFinite(stat.low) || !Number.isFinite(stat.high)) continue
        const cx = x(i),
          low = y(stat.low),
          high = y(stat.high)
        drawLine(cx, low, cx, high, color + '88', 1.25)
        drawLine(cx - 3, low, cx + 3, low, color + 'a0')
        drawLine(cx - 3, high, cx + 3, high, color + 'a0')
      }
    }
    if (dashed) ctx.setLineDash([5, 4])
    ctx.strokeStyle = color
    ctx.lineWidth = 1.7
    ctx.beginPath()
    // Never interpolate across an undefined result, infinity or the log-zero row.
    let previous = NaN
    for (const [i, stat] of series.entries()) {
      const v = stat.mean
      if (Number.isNaN(v)) {
        previous = NaN
        continue
      }
      const section = Number.isFinite(v) && !(log && v === 0) ? 1 : v
      if (previous === section) ctx.lineTo(x(i), y(v))
      else ctx.moveTo(x(i), y(v))
      previous = section
    }
    ctx.stroke()
    ctx.setLineDash([])
    for (const [i, stat] of series.entries()) {
      if (Number.isNaN(stat.mean)) continue
      const cx = x(i),
        cy = y(stat.mean)
      const r = i === cursor ? 4.2 : plan.values.length > 140 ? 1.5 : 2.8
      ctx.beginPath()
      if (dashed) ctx.rect(cx - r, cy - r, r * 2, r * 2)
      else ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.strokeStyle = color
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.fillStyle = i === cursor ? color : '#10141a'
      ctx.fill()
    }
  }
  if (!shown.length || !valid)
    drawText(
      shown.length ? 'No defined observations' : 'All traces hidden',
      (left + right) / 2,
      (top + bottom) / 2,
      '#b1bdd0',
      'center',
    )
  if (cursor >= 0 && cursor < plan.values.length && shown.length && valid) {
    ctx.setLineDash([3, 4])
    drawLine(x(cursor), top, x(cursor), bottom, pinned ? '#f3ce76' : '#c0cddb')
    ctx.setLineDash([])
  }
  if (exporting) {
    const base = plan.base
    const meta = `${base.signal.modulation} · ${base.fs} Sa/s · ${base.n} samples · ${plan.seeds.length} trial(s) · mean${ci ? ' ± 95% CI' : ''}`
    drawText(meta, 15, h + 17, '#b6c3d6')
    for (const [i, s] of shown.entries()) {
      const { color, dashed } = keyStyle(plan, s)
      const cx = 16 + 198 * (i % cols),
        cy = h + 42 + 22 * Math.floor(i / cols)
      if (dashed) ctx.setLineDash([4, 3])
      drawLine(cx, cy, cx + 18, cy, color, 2)
      ctx.setLineDash([])
      drawText(plan.series[s].label, cx + 25, cy, '#d4deeb')
    }
  }
}
