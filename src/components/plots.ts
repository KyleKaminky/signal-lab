import { colors, samples, traceNames, type Trace } from '../dsp/analysis'
import type { IQ, Metrics } from '../model'
import type { Capture, Plot, PlotOptions } from './state'
import { fmt, short } from './fields'

type G = CanvasRenderingContext2D
type Series = ArrayLike<number>
export type Cursor = { x: number; y: number }
export type Scale = { left: number; right: number }
export type History = Pick<Metrics, 'ber' | 'evm'>[]
export type Pens = {
  key: string
  name: string
  color: string
  enabled: boolean
  x: IQ
  power: Float32Array
  peak: Float32Array
}[]
const mono = 'ui-monospace,Menlo,monospace',
  muted = '#97a5b8',
  grid = '#28303b',
  white = '#dbe5ef'
const cyan = colors.recovered,
  blue = colors.received,
  yellow = colors.estimated
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export function pens(data: Capture, v: PlotOptions): Pens {
  const { config: c, result: r, analysis: a } = data
  const lines: Pens = (
    [
      'clean',
      'interference',
      'received',
      'recovered',
      'estimated',
      'noise',
      'reference',
      'adc',
      'tx',
      'composite',
      'cancelled',
    ] as Trace[]
  ).map((k) => ({
    key: k,
    name: traceNames[k],
    color: colors[k],
    enabled: v.traces.includes(k),
    x: samples(r, k),
    ...a.spectra[k],
  }))
  if (v.isolated) return lines
  const enabled = c.sources.filter((s) => s.enabled)
  if (enabled.length > 1) {
    c.sources.forEach((s, i) => {
      if (s.enabled)
        lines.push({
          key: 'J' + s.id,
          name: 'J' + s.id,
          color: ['#ff5765', '#ffab57', '#ef777f', '#f65d27'][i % 4],
          enabled: s.visible,
          x: r.individual[i],
          ...a.individual[i],
        })
    })
  } else lines[1].enabled &&= !!enabled[0]?.visible
  return lines
}
function line(g: G, x: number, y: number, x2: number, y2: number, color: string, width = 1) {
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(x2, y2)
  g.lineWidth = width
  g.strokeStyle = color
  g.stroke()
}
function label(
  g: G,
  s: string,
  x: number,
  y: number,
  align: CanvasTextAlign = 'center',
  color = muted,
  size = 10,
) {
  g.fillStyle = color
  g.font = size + 'px ' + mono
  g.textAlign = align
  g.textBaseline = 'middle'
  g.fillText(s, x, y)
}
function message(g: G, s: string, w: number, h: number) {
  label(g, s, w / 2, h / 2, 'center', muted, 11)
}
function ticks(a: number, b: number, count: number) {
  const range = b - a || 1
  const step = range / Math.max(2, count)
  const p = 10 ** Math.floor(Math.log10(step))
  const unit = ([1, 2, 2.5, 5, 10].find((v) => v * p >= step) ?? 10) * p
  const arr: number[] = []
  for (let i = Math.ceil(a / unit - 1e-6); i <= Math.floor(b / unit + 1e-6) && arr.length < 30; i++)
    arr.push(short(i * unit, 8))
  return arr
}
function extent(x: Series, start = 0, end = x.length) {
  let lo = Infinity,
    hi = -Infinity
  for (let i = start; i < end; i++)
    if (Number.isFinite(x[i])) {
      lo = Math.min(lo, x[i])
      hi = Math.max(hi, x[i])
    }
  return [lo, hi]
}
function range(x: Series, pad = 0.12) {
  let [lo, hi] = extent(x)
  if (!isFinite(lo)) return [-1, 1]
  const margin = (hi - lo) * pad || Math.max(0.1, Math.abs(hi) * pad)
  return [lo - margin, hi + margin]
}
function axis(
  g: G,
  w: number,
  h: number,
  min: number,
  max: number,
  low: number,
  high: number,
  xlabel: string,
  ylabel: string,
  right = 19,
  left = 49,
  xt?: number[],
  yt?: number[],
) {
  const top = 13,
    bottom = h - 36,
    ww = w - left - right,
    hh = bottom - top
  const X = (x: number) => left + ((x - min) / (max - min)) * ww,
    Y = (y: number) => bottom - ((y - low) / (high - low)) * hh
  const xTicks = xt ?? ticks(min, max, Math.floor(ww / 49)),
    yTicks = yt ?? ticks(low, high, Math.floor(hh / 29))
  for (const x of xTicks) {
    const xp = Math.round(X(x)) + 0.5
    line(g, xp, top, xp, bottom, x === 0 ? '#3d4858' : grid)
    label(g, String(+x.toPrecision(5)), xp, bottom + 12)
  }
  for (const y of yTicks) {
    const yp = Math.round(Y(y)) + 0.5
    line(g, left, yp, w - right, yp, y === 0 ? '#405064' : grid)
    label(g, String(+y.toPrecision(4)), left - 7, yp, 'right')
  }
  label(g, xlabel, left + ww / 2, h - 8)
  g.save()
  g.translate(10, top + hh / 2)
  g.rotate(-Math.PI / 2)
  label(g, ylabel, 0, 0)
  g.restore()
  g.strokeStyle = '#34404c'
  g.lineWidth = 1
  g.strokeRect(left + 0.5, top + 0.5, ww, hh)
  g.save()
  g.beginPath()
  g.rect(left, top, ww, hh)
  g.clip()
  return {
    X,
    Y,
    ww,
    hh,
    top,
    bottom,
    left,
    min,
    max,
    low,
    high,
    xf: (i: number) => min + clamp((i - left) / ww) * (max - min),
    yf: (i: number) => high - clamp((i - top) / hh) * (high - low),
  }
}
type Ax = ReturnType<typeof axis>
function trace(
  g: G,
  a: Ax,
  n: number,
  x: (i: number) => number,
  y: (i: number) => number,
  col: string,
  width = 1.15,
  fill = false,
) {
  g.beginPath()
  let prev = false,
    x0 = 0,
    last = 0
  for (let i = 0; i < n; i++) {
    const v = y(i),
      xx = a.X(x(i))
    if (!Number.isFinite(v)) {
      prev = false
      continue
    }
    if (!prev) {
      g.moveTo(xx, a.Y(v))
      x0 = xx
    } else g.lineTo(xx, a.Y(v))
    last = xx
    prev = true
  }
  g.lineJoin = 'round'
  g.strokeStyle = col
  g.lineWidth = width
  g.stroke()
  if (fill && prev) {
    g.lineTo(last, a.bottom)
    g.lineTo(x0, a.bottom)
    g.closePath()
    g.fillStyle = col + '16'
    g.fill()
  }
}
function cursor(g: G, a: Ax, at: Cursor | undefined, lines: (v: number, y: number) => string[]) {
  g.restore()
  if (!at || at.x < a.left || at.x > a.left + a.ww || at.y < a.top || at.y > a.bottom) return
  g.setLineDash([3, 3])
  line(g, at.x, a.top, at.x, a.bottom, '#cdd6e397')
  line(g, a.left, at.y, a.left + a.ww, at.y, '#cdd6e364')
  g.setLineDash([])
  const text = lines(a.xf(at.x), a.yf(at.y))
  g.font = '11px ' + mono
  const width = Math.max(...text.map((s) => g.measureText(s).width)) + 18,
    height = 16 * text.length + 10
  const x = at.x + width + 12 > a.left + a.ww ? Math.max(0, at.x - width - 10) : at.x + 10,
    y = clamp(at.y - height - 10, 4, Math.max(4, a.bottom - height))
  g.fillStyle = '#19212bf5'
  g.fillRect(x, y, width, height)
  g.strokeStyle = '#526175'
  g.strokeRect(x + 0.5, y + 0.5, width, height)
  text.forEach((s, i) => label(g, s, x + 9, y + 13 + i * 16, 'left', white, 11))
}
const palette = Array.from({ length: 256 }, (_, i) => {
  const stops = [
    [7, 12, 25],
    [15, 32, 70],
    [22, 61, 129],
    [21, 112, 195],
    [31, 184, 211],
    [104, 225, 196],
    [250, 228, 107],
    [255, 138, 60],
    [239, 67, 55],
  ]
  const t = (i / 255) * (stops.length - 1),
    j = Math.min(stops.length - 2, Math.floor(t))
  return stops[j].map((k, m) => Math.round(k + (t - j) * (stops[j + 1][m] - k)))
})
const maps = new WeakMap<Float32Array, { key: string; img: HTMLCanvasElement }>()
function heat(arr: Float32Array, width: number, rows: number, v: PlotOptions) {
  const key = [v.auto, v.minDb, v.maxDb].join('|')
  let [lo, hi] = [v.minDb, v.maxDb]
  if (v.auto) {
    const peak = extent(arr)[1]
    hi = Number.isFinite(peak) ? Math.ceil(peak / 5) * 5 : 0
    lo = hi - 55
  }
  let cached = maps.get(arr)
  if (!cached || key !== cached.key) {
    const img = document.createElement('canvas')
    img.width = width
    img.height = rows
    const ctx = img.getContext('2d')!,
      data = ctx.createImageData(width, rows)
    for (let i = 0; i < arr.length; i++) {
      const rgb = palette[clamp(Math.floor(((arr[i] - lo) / (hi - lo)) * 255), 0, 255)] ?? palette[0]
      const k = 4 * ((rows - Math.floor(i / width) - 1) * width + (i % width))
      data.data[k] = rgb[0]
      data.data[k + 1] = rgb[1]
      data.data[k + 2] = rgb[2]
      data.data[k + 3] = 255
    }
    ctx.putImageData(data, 0, 0)
    cached = { img, key }
    maps.set(arr, cached)
  }
  return { lo, hi, img: cached.img }
}
function constellation(
  g: G,
  x: IQ,
  ideal: IQ,
  w: number,
  h: number,
  color: string,
  density: boolean,
  at?: Cursor,
) {
  if (!x.length) {
    message(g, 'No symbols', w, h)
    return
  }
  const size = Math.min(w - 43, h - 22),
    cx = (w + 10) / 2,
    cy = (h - 8) / 2
  const max = Math.max(1.5, ...Array.from(ideal, Math.abs).map((v) => v * 1.18))
  let ss = 0
  for (const k of x) ss += k * k
  const limit = Math.ceil(Math.max(max, 2.55 * Math.sqrt(ss / x.length)) * 2) / 2
  const factor = size / (limit * 2),
    x0 = cx - size / 2,
    y0 = cy - size / 2
  g.strokeStyle = '#34404c'
  g.lineWidth = 1
  g.strokeRect(x0, y0, size, size)
  const step = limit <= 2 ? 0.5 : limit / 4
  for (let v = 0; v <= limit + 0.001; v += step) {
    for (const sign of v ? [1, -1] : [1]) {
      const pos = sign * v,
        xx = cx + pos * factor,
        yy = cy - pos * factor
      const c = pos === 0 ? '#596677' : grid
      line(g, xx, y0, xx, y0 + size, c)
      line(g, x0, yy, x0 + size, yy, c)
      if (v === 0 || v === limit || (v === 1 && limit <= 2 && size > 170)) {
        const value = String(short(pos, 2))
        label(g, value, xx, y0 + size + 10, 'center', muted, 9)
        label(g, value, x0 - 5, yy, 'right', muted, 9)
      }
    }
  }
  label(g, 'I', x0 + size + 9, cy, 'center', muted, 9)
  label(g, 'Q', cx + 6, y0 + 8, 'left', muted, 9)
  g.save()
  g.beginPath()
  g.rect(x0, y0, size, size)
  g.clip()
  const pixels = Math.ceil(size) + 1
  const bins = new Uint16Array(pixels * pixels)
  g.fillStyle = color
  for (let i = 0; i < x.length; i += 2) {
    const px = x[i] * factor + size / 2,
      py = size / 2 - x[i + 1] * factor
    if (px < 0 || py < 0 || px > size || py > size) continue
    const k = Math.floor(px) + Math.floor(py) * pixels
    const v = bins[k]++
    g.globalAlpha = density ? clamp(0.58 + v * 0.15) : 0.85
    if (v > 3 && density) g.fillStyle = '#e9ffff'
    else g.fillStyle = color
    g.fillRect(x0 + px - 1, y0 + py - 1, 2, 2)
  }
  g.restore()
  for (let i = 0; i < ideal.length; i += 2) {
    const px = cx + ideal[i] * factor,
      py = cy - ideal[i + 1] * factor
    line(g, px - 4, py, px + 4, py, '#fff', 1.4)
    line(g, px, py - 4, px, py + 4, '#fff', 1.4)
  }
  if (at && Math.abs(at.x - cx) < size / 2 && Math.abs(at.y - cy) < size / 2) {
    label(
      g,
      'I ' + fmt((at.x - cx) / factor) + '  Q ' + fmt((cy - at.y) / factor),
      cx,
      y0 + 10,
      'center',
      white,
    )
  }
}

export function render(
  g: G,
  w: number,
  h: number,
  name: Plot,
  data: Capture,
  v: PlotOptions,
  scale: Scale,
  at: Cursor | undefined,
  history: History,
  peaks: Map<string, Float32Array>,
  sub = 0,
  markers: number[] = [],
) {
  if (w < 60 || h < 50) return
  const { result: r, config: c, analysis: a } = data,
    { left, right } = scale
  const total = (c.n / c.fs) * 1000
  const full = c.fs / 1000,
    min = (left - 0.5) * full,
    max = (right - 0.5) * full
  if (name === 'Spectrum' || name === 'Waveform') {
    const list = pens(data, v).filter((s) => s.enabled)
    if (!list.length) {
      message(g, 'Select a trace', w, h)
      return
    }
    if (name === 'Spectrum') {
      let top = -Infinity,
        bottom = Infinity
      for (const p of list) {
        const [lo, hi] = extent(p.power, Math.floor(left * a.size), Math.ceil(right * a.size))
        if (isFinite(hi)) top = Math.max(top, hi)
        if (v.peak) top = Math.max(top, extent(peaks.get(p.key) ?? p.peak)[1])
        if (isFinite(lo)) bottom = Math.min(bottom, lo)
      }
      if (!isFinite(top)) {
        message(g, 'No spectral energy', w, h)
        return
      }
      const upper = Math.ceil((top + 4) / 10) * 10,
        lower = Math.max(upper - 100, Math.min(upper - 50, Math.floor((bottom - 3) / 10) * 10))
      const ax = axis(g, w, h, min, max, lower, upper, 'Frequency (kHz)', 'PSD (dB/Hz)', 22, 55)
      const order = ['noise', 'received', 'interference', 'estimated', 'recovered', 'clean']
      list.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
      for (const p of list) {
        const f = (i: number) => full * (i / a.size - 0.5)
        if (v.peak) {
          let pk = peaks.get(p.key)
          if (!pk || pk.length !== a.size) {
            pk = p.peak.slice()
            peaks.set(p.key, pk)
          }
          for (let i = 0; i < pk.length; i++) pk[i] = Math.max(pk[i], p.peak[i])
          g.globalAlpha = 0.5
          trace(g, ax, a.size, f, (i) => pk![i], p.color, 1)
          g.globalAlpha = 1
        } else peaks.clear()
        const primary = p.key === 'recovered' || p.key === 'received'
        g.globalAlpha = primary ? 0.98 : 0.88
        trace(g, ax, a.size, f, (i) => p.power[i], p.color, primary ? 1.3 : 1, primary)
      }
      g.globalAlpha = 1
      for (const [i, f] of markers.entries()) {
        const x = ax.X(f)
        g.setLineDash([4, 3])
        line(g, x, ax.top, x, ax.bottom, yellow)
        g.setLineDash([])
        label(
          g,
          'M' + (i + 1) + ' ' + fmt(f, 2),
          x + (x > w - 110 ? -4 : 4),
          ax.top + 10 + 12 * i,
          x > w - 110 ? 'right' : 'left',
          yellow,
        )
      }
      cursor(g, ax, at, (x) => [
        fmt(x, 3) + ' kHz',
        ...list.map(
          (p) =>
            p.name +
            '  ' +
            fmt(p.power[clamp(Math.round((x / full + 0.5) * a.size), 0, a.size - 1)], 1) +
            ' dB/Hz',
        ),
      ])
    } else {
      const value = (x: IQ, k: number) =>
        v.waveMode === 'I'
          ? x[2 * k]
          : v.waveMode === 'Q'
            ? x[2 * k + 1]
            : v.waveMode === 'Magnitude'
              ? Math.hypot(x[2 * k], x[2 * k + 1])
              : Math.atan2(x[2 * k + 1], x[2 * k])
      const start = Math.floor(left * c.n),
        stop = Math.ceil(right * c.n)
      let bound = 0.001
      for (const p of list)
        for (let i = start; i < stop; i++) bound = Math.max(bound, Math.abs(value(p.x, i)))
      const ax = axis(
        g,
        w,
        h,
        (start * 1e6) / c.fs,
        (stop * 1e6) / c.fs,
        v.waveMode === 'Magnitude' ? 0 : -bound * 1.1,
        bound * 1.1,
        'Time (µs)',
        v.waveMode === 'Phase' ? 'rad' : 'Amplitude',
      )
      for (const p of list)
        trace(
          g,
          ax,
          stop - start,
          (i) => ((i + start) * 1e6) / c.fs,
          (i) => value(p.x, i + start),
          p.color,
        )
      cursor(g, ax, at, (x) => [
        fmt(x, 2) + ' µs',
        ...list.map(
          (p) => p.name + '  ' + fmt(value(p.x, Math.min(c.n - 1, Math.round(x * 1e-6 * c.fs))), 4),
        ),
      ])
    }
  } else if (name === 'Waterfall') {
    const { lo, hi, img } = heat(a.waterfall, a.width, a.rows, v)
    const t0 = (500 * a.width) / c.fs,
      t1 = total - t0
    const ax = axis(g, w, h, min, max, t0, t1, 'Frequency (kHz)', 'Time (ms)', 67, 55)
    g.imageSmoothingEnabled = true
    g.drawImage(img, left * a.width, 0, (right - left) * a.width, a.rows, ax.left, ax.top, ax.ww, ax.hh)
    g.restore()
    for (let i = 0; i < 256; i++) {
      g.fillStyle = 'rgb(' + palette[255 - i].join(',') + ')'
      g.fillRect(w - 51, ax.top + (i * ax.hh) / 256, 10, ax.hh / 256 + 1)
    }
    for (let i = 0; i <= 4; i++)
      label(g, String(short(hi - (i * (hi - lo)) / 4, 1)), w - 36, ax.top + (ax.hh * i) / 4, 'left')
    label(g, 'dB/Hz', w - 33, ax.bottom + 14)
    g.save()
    cursor(g, ax, at, (x, y) => [
      fmt(x, 2) + ' kHz',
      fmt(y, 3) + ' ms',
      fmt(
        a.waterfall[
          clamp(Math.floor((x / full + 0.5) * a.width), 0, a.width - 1) +
            Math.round(((y - t0) / (t1 - t0)) * (a.rows - 1)) * a.width
        ],
        1,
      ) + ' dB/Hz',
    ])
  } else if (name === 'Constellation') {
    constellation(
      g,
      sub ? r.after.symbols : r.before.symbols,
      r.tx.ideal,
      w,
      h,
      sub ? cyan : blue,
      v.density,
      at,
    )
  } else if (name === 'Cancellation convergence') {
    const key = v.convergence === 'Depth' ? 'depth' : v.convergence === 'Residual' ? 'residual' : 'error'
    const vals = r.curve.map((p) => p[key])
    if (!vals.some(isFinite)) {
      message(
        g,
        vals.some((v) => v === Infinity)
          ? '∞ dB · zero residual'
          : vals.some((v) => v === -Infinity)
            ? '−∞ dB · zero power'
            : 'No interference energy',
        w,
        h,
      )
      return
    }
    let [low, high] = range(vals, 0.07)
    const by = high - low > 16 ? 5 : high - low > 4 ? 2 : 1
    low = Math.floor(low / by) * by
    high = Math.ceil(high / by) * by
    const ax = axis(g, w, h, 0, total, low, high, 'Time (ms)', v.convergence + ' (dB)', 18, 49)
    trace(
      g,
      ax,
      vals.length,
      (i) => r.curve[i].time,
      (i) => vals[i],
      key === 'depth' ? cyan : key === 'residual' ? colors.interference : yellow,
      1.5,
      true,
    )
    cursor(g, ax, at, (x) => {
      const k = r.curve.find((p) => p.time >= x) ?? r.curve.at(-1)!
      return [
        fmt(k.time, 3) + ' ms',
        'Depth  ' + fmt(k.depth) + ' dB',
        'Residual  ' + fmt(k.residual) + ' dB',
        'Output  ' + fmt(k.error) + ' dB',
      ]
    })
  } else if (name === 'ADC histogram') {
    const m = a.histogram,
      peak = extent(m)[1],
      b = a.vmax
    const ax = axis(g, w, h, -b, b, 0, peak * 1.1, 'I or Q (V)', 'Count')
    g.fillStyle = blue
    for (let i = 0; i < m.length; i++)
      g.fillRect(ax.left + (i * ax.ww) / m.length, ax.Y(m[i]), ax.ww / m.length - 0.3, ax.bottom - ax.Y(m[i]))
    if (c.rx.bits)
      for (const v of [-1, 1]) {
        const x = ax.X(v * c.rx.fullScale)
        line(g, x, ax.top, x, ax.bottom, colors.interference, 2)
      }
    cursor(g, ax, at, (x) => [
      fmt(x, 4) + ' V',
      m[clamp(Math.floor(((x / b + 1) * m.length) / 2), 0, m.length - 1)] + ' components',
    ])
  } else if (name === 'Cross-correlation') {
    if (!isFinite(a.correlation[0])) {
      message(g, 'No correlation energy', w, h)
      return
    }
    const lag = c.sources.find((s) => s.enabled)?.channel.delay ?? 0
    const lim = Math.min(c.n - 1, Math.max(80, Math.ceil(lag) + 20, Math.abs(Math.ceil(c.ref.timing)) + 20))
    const start = Math.floor((left * 2 - 1) * lim),
      stop = Math.ceil((right * 2 - 1) * lim)
    const ax = axis(g, w, h, start, stop, 0, 1.05, 'Lag (samples)', '|ρ|')
    const xx = ax.X(lag)
    line(g, xx, ax.top, xx, ax.bottom, yellow)
    label(g, 'τ ' + lag, xx + 5, ax.top + 10, 'left', yellow)
    trace(
      g,
      ax,
      stop - start + 1,
      (k) => start + k,
      (k) => a.correlation[c.n - 1 + start + k],
      cyan,
      1.5,
      true,
    )
    cursor(g, ax, at, (x) => [
      Math.round(x) + ' samples',
      '|ρ| ' + fmt(a.correlation[c.n - 1 + Math.round(x)], 4),
    ])
  } else if (name === 'Impulse response') {
    const len = Math.max(r.taps.length, r.weights.length) / 2
    if (!len) {
      message(g, 'No channel taps', w, h)
      return
    }
    const phase = v.impulse === 'Phase'
    const value = (x: IQ, i: number) =>
      phase
        ? x[2 * i] === 0 && x[2 * i + 1] === 0
          ? NaN
          : (Math.atan2(x[2 * i + 1], x[2 * i]) * 180) / Math.PI
        : Math.hypot(x[2 * i], x[2 * i + 1])
    let bound = 0.01
    for (const x of [r.taps, r.weights])
      for (let i = 0; i < x.length / 2; i++) bound = Math.max(bound, value(x, i))
    const ax = axis(
      g,
      w,
      h,
      -0.5,
      len - 0.5,
      phase ? -180 : 0,
      phase ? 180 : bound * 1.1,
      'Delay (samples)',
      phase ? 'Phase (°)' : 'Magnitude',
    )
    for (const [j, x] of [r.taps, r.weights].entries())
      for (let i = 0; i < x.length / 2; i++) {
        const xx = ax.X(i) + (j ? 2 : -2),
          y = ax.Y(value(x, i)),
          col = j ? yellow : colors.interference
        line(g, xx, ax.Y(0), xx, y, col, 2)
        g.fillStyle = col
        g.fillRect(xx - 2, y - 2, 4, 4)
      }
    cursor(g, ax, at, (x) => [
      'Lag ' + Math.round(x),
      'Actual ' + fmt(value(r.taps, Math.round(x)), 3),
      'Estimate ' + fmt(value(r.weights, Math.round(x)), 3),
    ])
  } else if (name === 'Eye diagram') {
    if (r.tx.audio) {
      message(g, 'No symbol clock', w, h)
      return
    }
    const x = sub ? r.recovered : r.received,
      sps = c.signal.modulation === 'OFDM' ? c.signal.subcarriers + c.signal.prefix : c.signal.sps
    const count = Math.min(v.persistence, Math.floor((x.length / 2 - 1) / sps) - 1)
    const start = Math.max(0, Math.floor(x.length / 2 / sps) - count - 2)
    if (count < 1) {
      message(g, 'Need two symbols', w, h)
      return
    }
    const [lo, hi] = range(x.subarray(start * sps * 2))
    const ax = axis(
      g,
      w,
      h,
      0,
      2,
      lo,
      hi,
      c.signal.modulation === 'DSSS' ? 'Chip periods' : 'Symbol periods',
      'I',
      10,
      40,
    )
    g.globalAlpha = clamp(14 / count, 0.04, 0.45)
    for (let k = 0; k < count; k++)
      trace(
        g,
        ax,
        2 * sps + 1,
        (i) => i / sps,
        (i) => x[2 * ((k + start) * sps + i)],
        sub ? cyan : blue,
        1,
      )
    g.globalAlpha = 1
    cursor(g, ax, at, (x, y) => [fmt(x) + ' T', fmt(y, 3)])
  } else if (name === 'BER & EVM history') {
    const series = history.flatMap((h) => [h.evm, 100 * h.ber])
    if (!series.some(isFinite)) {
      message(g, 'No digital decisions', w, h)
      return
    }
    const ax = axis(
      g,
      w,
      h,
      1,
      Math.max(2, history.length),
      0,
      Math.max(0.1, extent(series)[1] * 1.1),
      'Capture (rolling)',
      '%',
      19,
      49,
      history.length <= 8 ? history.map((_, i) => i + 1) : undefined,
    )
    for (const k of ['ber', 'evm'] as const) {
      const val = (i: number) => history[i][k] * (k === 'ber' ? 100 : 1)
      trace(g, ax, history.length, (i) => i + 1, val, k === 'ber' ? colors.interference : cyan, 1.7)
      g.fillStyle = k === 'ber' ? colors.interference : cyan
      history.forEach((_, i) => g.fillRect(ax.X(i + 1) - 2, ax.Y(val(i)) - 2, 4, 4))
    }
    cursor(g, ax, at, (x) => [
      'Capture ' + Math.round(x),
      'BER ' + fmt((history[Math.round(x) - 1]?.ber ?? NaN) * 100, 3) + '%',
      'EVM ' + fmt(history[Math.round(x) - 1]?.evm) + '%',
    ])
  }
}
