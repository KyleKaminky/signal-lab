import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2, Download } from 'lucide-react'
import type { Chart, Series, Color } from './types'

export const ink: Record<Color, string> = {
  cyan: '#58e1ee',
  green: '#68e4ab',
  orange: '#ff9876',
  blue: '#76acff',
  violet: '#baa5ff',
  yellow: '#f8d474',
  gray: '#a3afbf',
}
const xat = (s: Series, i: number) => s.x?.[i] ?? (s.x0 ?? 0) + (s.dx ?? 1) * i
const fmt = (n: number) => (Math.abs(n) < 1e-12 ? '0' : String(+n.toPrecision(5)))
function bounds(series: Series[], x: boolean) {
  let low = Infinity,
    high = -Infinity
  for (const s of series)
    for (let i = 0; i < s.y.length; i++) {
      const n = x ? xat(s, i) : s.y[i]
      if (Number.isFinite(n)) {
        low = Math.min(n, low)
        high = Math.max(n, high)
      }
    }
  if (!isFinite(low)) return [0, 1]
  if (low === high) return [low - 1, high + 1]
  const pad = x ? 0 : (high - low) * 0.08
  return [low - pad, high + pad]
}
function ticks(a: number, b: number, count: number) {
  const raw = (b - a) / count
  if (!(raw > 0)) return []
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = mag * ([1, 2, 2.5, 5, 10].find((n) => n * mag >= raw) ?? 10)
  const start = Math.ceil(a / step - 1e-8) * step
  const result = []
  for (let i = 0; i <= count + 1 && start + i * step <= b + step * 1e-8; i++) result.push(start + i * step)
  return result
}
function draw(canvas: HTMLCanvasElement, c: Chart, hidden: Set<string>, cursor: number[] | null) {
  const g = canvas.getContext('2d')!,
    dpr = window.devicePixelRatio || 1
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (w < 100 || h < 90) return
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, w, h)
  const [a, b] = c.xRange ?? bounds(c.series, true),
    [m, n] = c.yRange ?? bounds(c.series, false)
  const pw = w - 86,
    ph = h - 59,
    size = Math.min(pw, ph),
    W = c.square ? size : pw,
    H = c.square ? size : ph
  const L = 64 + (pw - W) / 2,
    T = 13 + (ph - H) / 2,
    R = L + W,
    B = T + H
  const X = (x: number) => L + (W * (x - a)) / (b - a),
    Y = (y: number) => T + (H * (n - y)) / (n - m)
  function line(x: number, y: number, r: number, s: number) {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(r, s)
    g.stroke()
  }
  const mono = '11px ui-monospace,Menlo,monospace'
  g.font = mono
  g.lineWidth = 1
  g.fillStyle = '#adbcc9'
  g.textAlign = 'center'
  for (const v of ticks(
    a,
    b,
    Math.max(2, Math.floor(W / (Math.max(Math.abs(a), Math.abs(b)) > 1000 ? 51 : 42))),
  )) {
    const x = Math.round(X(v)) + 0.5
    g.strokeStyle = Math.abs(v) < 1e-10 ? '#476070' : '#283944'
    line(x, T, x, B)
    g.fillText(fmt(v), x, B + 17)
  }
  g.textAlign = 'right'
  for (const v of ticks(m, n, Math.max(3, Math.ceil(H / 28)))) {
    const y = Math.round(Y(v)) + 0.5
    g.strokeStyle = Math.abs(v) < 1e-10 ? '#536d7b' : '#283944'
    line(L, y, R, y)
    g.fillText(fmt(v), L - 8, y + 3.5, 38)
  }
  g.font = '500 11px "Inter Variable",sans-serif'
  g.textAlign = 'center'
  g.fillText(c.xLabel, L + W / 2, B + 37, W)
  g.save()
  g.translate(L - 50, T + H / 2)
  g.rotate(-Math.PI / 2)
  g.fillText(c.yLabel, 0, 0, H)
  g.restore()
  g.save()
  g.beginPath()
  g.rect(L - 1, T - 1, W + 2, H + 2)
  g.clip()
  let closest = Infinity,
    probe: { x: number; y: number; label: string; color: string } | undefined
  c.series.forEach((s, k) => {
    if (hidden.has(s.name) || !s.y.length) return
    const color = ink[s.color],
      style = s.style || 'line',
      last = s.y.length - 1
    g.save()
    g.lineJoin = 'round'
    g.lineCap = 'round'
    g.lineWidth = 1.85
    g.strokeStyle = g.fillStyle = color
    g.globalAlpha = s.opacity ?? 1
    if (['line', 'lineDots', 'step'].includes(style)) {
      g.beginPath()
      for (let i = 0; i <= last; i++) {
        const x = X(xat(s, i)),
          y = Y(s.y[i])
        if (style === 'step' && i) g.lineTo(x, Y(s.y[i - 1]))
        g.lineTo(x, y)
      }
      g.stroke()
      if (s.fill) {
        g.lineTo(X(xat(s, last)), Y(0))
        g.lineTo(X(xat(s, 0)), Y(0))
        g.closePath()
        g.globalAlpha *= 0.105
        g.fill()
        g.globalAlpha = s.opacity ?? 1
      }
    }
    for (let i = style === 'vector' ? last : 0; i <= last; i++) {
      const u = xat(s, i),
        v = s.y[i],
        x = X(u),
        y = Y(v)
      if (cursor && x >= L && x <= R && y >= T && y <= B) {
        const dist = (x - cursor[0]) ** 2 + (y - cursor[1]) ** 2
        if (dist < closest) {
          closest = dist
          probe = { x, y, label: s.name + '   ' + fmt(u) + ', ' + fmt(v), color }
        }
      }
      if (style === 'stems') line(x, Y(0), x, y)
      if (style === 'bars')
        g.fillRect(
          x - Math.max(1, (W / (last + 1)) * 0.8) / 2,
          Y(0),
          Math.max(1, (W / (last + 1)) * 0.8),
          y - Y(0),
        )
      if (style === 'dots' || style === 'lineDots' || style === 'stems') {
        g.beginPath()
        g.arc(x, y, last > 160 ? 1.85 : 3.2, 0, 2 * Math.PI)
        g.fill()
      } else if (style === 'cross') {
        line(x - 4, y, x + 4, y)
        line(x, y - 4, x, y + 4)
      } else if (style === 'vector') {
        const theta = Math.atan2(y - Y(0), x - X(0))
        g.lineWidth = 2.6
        line(X(0), Y(0), x, y)
        g.beginPath()
        g.moveTo(x, y)
        for (const d of [-0.4, 0.4]) g.lineTo(x - 12 * Math.cos(theta + d), y - 12 * Math.sin(theta + d))
        g.closePath()
        g.fill()
      }
    }
    g.restore()
  })
  if (c.marker) {
    const x = X(c.marker.x)
    g.strokeStyle = g.fillStyle = ink.yellow
    g.setLineDash([4, 4])
    line(x, T, x, B)
    if (c.marker.label) {
      g.textAlign = x > L + W / 2 ? 'right' : 'left'
      g.fillText(c.marker.label, x + (x > L + W / 2 ? -6 : 6), T + 13)
    }
  }
  g.restore()
  if (probe && cursor && cursor[0] >= L && cursor[0] <= R && cursor[1] >= T && cursor[1] <= B) {
    const { x, y, label, color } = probe
    g.font = mono
    const width = Math.min(w - 10, g.measureText(label).width + 20),
      left = Math.max(5, Math.min(w - width - 5, x - width / 2)),
      top = y > T + 37 ? y - 35 : y + 10
    g.strokeStyle = '#b4cfdf85'
    line(x, T, x, B)
    g.fillStyle = color
    g.beginPath()
    g.arc(x, y, 4, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#263e4d'
    g.beginPath()
    g.roundRect(left, top, width, 24, 4)
    g.fill()
    g.fillStyle = '#fff'
    g.textAlign = 'left'
    g.fillText(label, left + 10, top + 16, width - 20)
  }
}
function csv(chart: Chart) {
  const rows = ['"Series","' + chart.xLabel + '","' + chart.yLabel + '"']
  for (const s of chart.series)
    for (let i = 0; i < s.y.length; i++)
      rows.push('"' + s.name.replaceAll('"', '""') + '",' + xat(s, i) + ',' + s.y[i])
  const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = chart.title + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
export function Scope({ chart, full = false }: { chart: Chart; full?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [hidden, hide] = useState(() => new Set<string>()),
    [big, setBig] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (big) dialog.current?.showModal()
    const el = canvas.current!
    const paint = (cursor: number[] | null = null) => draw(el, chart, hidden, cursor)
    const observer = new ResizeObserver(() => paint())
    observer.observe(el)
    paint()
    const move = (e: PointerEvent) => paint([e.offsetX, e.offsetY]),
      leave = () => paint()
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      observer.disconnect()
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  }, [chart, hidden, big])
  const content = (
    <div className="learn-scope">
      <div className="learn-scope-title">
        {chart.title}
        <span className="grow" />
        {full && (
          <button
            aria-label={'Export ' + chart.title + ' CSV'}
            title="Download trace data as CSV"
            onClick={() => csv(chart)}
          >
            <Download size={15} />
          </button>
        )}
        <button
          aria-label={(big ? 'Restore ' : 'Expand ') + chart.title}
          title={big ? 'Restore' : 'Expand chart'}
          onClick={() => setBig(!big)}
        >
          {big ? <Minimize2 size={16} /> : <Maximize2 size={15} />}
        </button>
      </div>
      <canvas
        ref={canvas}
        aria-label={
          chart.title +
          ' — ' +
          chart.xLabel +
          ', ' +
          chart.yLabel +
          '. ' +
          chart.series.map((s) => s.name).join(', ')
        }
        role="img"
      />
      {chart.series.length > 1 && (
        <div className="learn-scope-legend">
          {chart.series.map((s, i) => (
            <button
              key={i}
              aria-pressed={!hidden.has(s.name)}
              onClick={() => {
                const next = new Set(hidden)
                if (!next.delete(s.name)) next.add(s.name)
                hide(next)
              }}
            >
              <i style={{ background: ink[s.color] }} />
              {s.name}
            </button>
          ))}
        </div>
      )}
      {chart.note && <div className="learn-scope-note">{chart.note}</div>}
    </div>
  )
  return big ? (
    <dialog aria-label={chart.title} className="learn-scope-big" ref={dialog} onClose={() => setBig(false)}>
      {content}
    </dialog>
  ) : (
    content
  )
}
