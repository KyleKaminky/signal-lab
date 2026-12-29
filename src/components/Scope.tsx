import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { type Plot, type Capture, type PlotOptions } from './state'
import { render, type History, type Cursor, type Scale } from './plots'
const zoomable = ['Waterfall', 'Spectrum', 'Waveform', 'Cross-correlation']
const initial = (name: Plot, c: Capture) => ({
  left: 0,
  right: name === 'Waveform' ? Math.min(1, 320 / c.config.n) : 1,
})
export function Scope({
  name,
  data,
  plots,
  history,
  sub = 0,
}: {
  name: Plot
  data: Capture
  plots: PlotOptions
  history: History
  sub?: number
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [size, resize] = useState([0, 0]),
    [position, point] = useState<Cursor>(),
    [mark, pin] = useState<Cursor>()
  const [scale, zoom] = useState<Scale>(() => initial(name, data))
  const [markers, setMarkers] = useState<number[]>([])
  const press = useRef<{ x: number; start: Scale } | null>(null),
    peaks = useRef(new Map<string, Float32Array>())
  const allowed = zoomable.includes(name)
  const coords = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  useLayoutEffect(() => {
    const el = canvas.current!
    const observer = new ResizeObserver(([entry]) =>
      resize([entry.contentRect.width, entry.contentRect.height]),
    )
    observer.observe(el)
    const wheel = (e: WheelEvent) => {
      if (!allowed) return
      e.preventDefault()
      const at = Math.max(0, Math.min(1, (e.offsetX - 50) / (el.clientWidth - 70)))
      zoom(({ left, right }) => {
        const delta = right - left,
          span = Math.min(
            1,
            Math.max(
              5 / (name === 'Waveform' ? data.config.n : data.analysis.size),
              delta * (e.deltaY > 0 ? 1.25 : 0.8),
            ),
          )
        const start = Math.max(0, Math.min(1 - span, left + (delta - span) * at))
        return { left: start, right: start + span }
      })
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      observer.disconnect()
      el.removeEventListener('wheel', wheel)
    }
  }, [name, data.config.n, data.analysis.size, allowed])
  useLayoutEffect(() => {
    zoom(initial(name, data))
    peaks.current.clear()
    pin(undefined)
    setMarkers([])
  }, [name, data.config.n, data.config.fs, data.analysis.size])
  useLayoutEffect(() => {
    const el = canvas.current!,
      g = el.getContext('2d')!,
      dpr = window.devicePixelRatio || 1
    const [w, h] = size
    if (!w || !h) return
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
      el.width = w * dpr
      el.height = h * dpr
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, w, h)
    render(g, w, h, name, data, plots, scale, mark ?? position, history, peaks.current, sub, markers)
  }, [size, data, plots, scale, position, mark, history, name, sub, markers])
  return (
    <canvas
      className="scope"
      aria-label={name}
      ref={canvas}
      onPointerDown={(e) => {
        press.current = { x: e.clientX, start: scale }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerUp={(e) => {
        if (press.current && Math.abs(e.clientX - press.current.x) < 3) {
          if (name === 'Spectrum' && e.shiftKey) {
            const q = (coords(e).x - 55) / (size[0] - 77)
            if (q >= 0 && q <= 1) {
              const f = ((scale.left + (scale.right - scale.left) * q - 0.5) * data.config.fs) / 1000
              setMarkers((m) => [...m.slice(-3), f])
            }
          } else pin(mark ? undefined : coords(e))
        }
        press.current = null
      }}
      onPointerCancel={() => (press.current = null)}
      onPointerLeave={() => point(undefined)}
      onDoubleClick={() => {
        zoom(initial(name, data))
        pin(undefined)
        setMarkers([])
        peaks.current.clear()
      }}
      onPointerMove={(e) => {
        if (allowed && press.current) {
          const { start, x } = press.current,
            delta = start.right - start.left
          const left = Math.max(
            0,
            Math.min(1 - delta, start.left + ((x - e.clientX) * delta) / (size[0] - 70)),
          )
          zoom({ left, right: left + delta })
        } else point(coords(e))
      }}
    />
  )
}
