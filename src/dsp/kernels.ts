// Interleaved complex sample operations. Lengths outside the capture have zero signal.
import type { IQ } from '../model'

export const TAU = 2 * Math.PI
export const radians = Math.PI / 180

export function add(target: IQ, x: IQ, scale = 1): IQ {
  for (let n = 0; n < x.length && n < target.length; n++) target[n] += scale * x[n]
  return target
}

export function difference(a: IQ, b: IQ): IQ {
  return add(a.slice(), b, -1)
}

export function rotate(x: IQ, amplitude: number, phase: number, cycles = 0): IQ {
  if (phase === 0 && cycles === 0 && amplitude === 1) return x
  const rate = TAU * cycles
  let ar = amplitude * Math.cos(phase),
    ai = amplitude * Math.sin(phase)
  for (let n = 0; n < x.length; n += 2) {
    if (rate) {
      const p = phase + rate * (n / 2)
      ar = amplitude * Math.cos(p)
      ai = amplitude * Math.sin(p)
    }
    const re = ar * x[n] - ai * x[n + 1]
    x[n + 1] = ar * x[n + 1] + ai * x[n]
    x[n] = re
  }
  return x
}

// Lanczos interpolator. Normalize the full stencil for unity DC gain.
// Near record boundaries, missing input samples are zero, not wrapped.
const radius = 8
function stencil(h: Float64Array, frac: number) {
  let sum = 0
  for (let i = 0; i < h.length; ++i) {
    const u = Math.PI * (i + 1 - radius - frac)
    h[i] = u === 0 ? 1 : (Math.sin(u) * Math.sin(u / radius) * radius) / (u * u)
    sum += h[i]
  }
  for (let i = 0; i < h.length; ++i) h[i] /= sum
}

export function delay(x: IQ, samples: number, clockPpm = 0): IQ {
  const out = new Float64Array(x.length)
  if (!clockPpm && Number.isInteger(samples)) {
    const shift = 2 * samples
    if (Math.abs(shift) < x.length)
      out.set(x.subarray(Math.max(-shift, 0), Math.min(x.length, x.length - shift)), Math.max(shift, 0))
    return out
  }
  const h = new Float64Array(radius * 2)
  let last = -1
  for (let n = 0; n < x.length / 2; ++n) {
    const t = n * (1 + clockPpm * 1e-6) - samples
    const base = Math.floor(t)
    const frac = t - base
    if (Math.abs(last - frac) > 1e-10) {
      stencil(h, frac)
      last = frac
    }
    let i = 0,
      q = 0
    const pos = base + 1 - radius
    for (let j = Math.max(0, -pos); j < h.length && pos + j < x.length / 2; ++j) {
      const k = (pos + j) * 2
      i += h[j] * x[k]
      q += h[j] * x[k + 1]
    }
    out[2 * n] = i
    out[2 * n + 1] = q
  }
  return out
}

// Odd-length Blackman-windowed sinc. Center frequency and full bandwidth in cycles/sample.
// Group delay is removed by noncausal alignment in this offline instrument.
export function bandFilter(x: IQ, center: number, width: number, length: number, stop = false): IQ {
  const R = Math.max(1, Math.floor(length / 2))
  const h = new Float64Array((2 * R + 1) * 2)
  let scale = 0
  width = Math.min(1, Math.max(width, 1e-12))
  for (let k = -R; k <= R; ++k) {
    const u = Math.PI * k
    const win = 0.42 + 0.5 * Math.cos(u / R) + 0.08 * Math.cos((2 * u) / R)
    const w = win * (k === 0 ? width : Math.sin(width * u) / u)
    scale += w
    h[2 * (k + R)] = w * Math.cos(2 * u * center)
    h[2 * (k + R) + 1] = w * Math.sin(2 * u * center)
  }
  for (let k = 0; k < h.length; ++k) h[k] /= scale
  const out = new Float64Array(x.length)
  for (let n = 0; n < x.length; n += 2) {
    let i = 0,
      q = 0
    const end = Math.min(h.length, n + R * 2 + 2)
    for (let j = Math.max(0, n + R * 2 - x.length + 2); j < end; j += 2) {
      const k = n + R * 2 - j
      i += h[j] * x[k] - h[j + 1] * x[k + 1]
      q += h[j] * x[k + 1] + h[j + 1] * x[k]
    }
    out[n] = stop ? x[n] - i : i
    out[n + 1] = stop ? x[n + 1] - q : q
  }
  return out
}

export function correlation(a: IQ, b: IQ): number {
  let aa = 0,
    bb = 0,
    i = 0,
    q = 0
  for (let k = 0; k < Math.min(a.length, b.length); k += 2) {
    aa += a[k] ** 2 + a[k + 1] ** 2
    bb += b[k] ** 2 + b[k + 1] ** 2
    i += a[k] * b[k] + a[k + 1] * b[k + 1]
    q += a[k] * b[k + 1] - a[k + 1] * b[k]
  }
  return aa && bb ? Math.min(1, Math.hypot(i, q) / Math.sqrt(aa * bb)) : NaN
}
