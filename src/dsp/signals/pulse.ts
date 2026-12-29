import type { IQ, Signal } from '../../model'

/** Symmetric root-Nyquist pulse, ±6 symbols. Evaluate the removable singularities analytically. */
export function rootRaisedCosine(sps: number, beta: number) {
  const radius = 6 * sps
  const h = new Float64Array(2 * radius + 1)
  let energy = 0
  for (let k = -radius; k <= radius; k++) {
    const t = k / sps
    const u = 4 * beta * t
    let w: number
    if (t === 0) w = 1 + beta * (4 / Math.PI - 1)
    else if (Math.abs(Math.abs(u) - 1) < 1e-8) {
      const p = Math.PI / (4 * beta)
      w = (beta / Math.SQRT2) * ((1 + 2 / Math.PI) * Math.sin(p) + (1 - 2 / Math.PI) * Math.cos(p))
    } else {
      const p = Math.PI * t
      w = (Math.sin((1 - beta) * p) + u * Math.cos((1 + beta) * p)) / (p * (1 - u * u))
    }
    h[k + radius] = w
    energy += w * w
  }
  const norm = Math.sqrt(sps / energy)
  for (let k = 0; k < h.length; k++) h[k] *= norm
  return h
}

type Pulse = Pick<Signal, 'sps' | 'rolloff' | 'pulse'>

export function shape(iq: IQ, symbols: IQ, pulse: Pulse) {
  const { sps } = pulse
  if (pulse.pulse === 'Rectangular' || sps === 1) {
    const n = Math.min(iq.length, symbols.length * sps)
    for (let k = 0; k < n; k += 2) {
      const j = 2 * Math.floor(k / (2 * sps))
      iq[k] = symbols[j]
      iq[k + 1] = symbols[j + 1]
    }
    return
  }
  const h = rootRaisedCosine(sps, pulse.rolloff)
  const first = (sps >> 1) - (h.length >> 1)
  for (let k = 0; k < symbols.length; k += 2) {
    const start = first + (k >> 1) * sps
    const stop = Math.min(h.length, iq.length / 2 - start)
    for (let j = Math.max(0, -start); j < stop; j++) {
      const p = (start + j) * 2
      iq[p] += h[j] * symbols[k]
      iq[p + 1] += h[j] * symbols[k + 1]
    }
  }
}

/** Integrate-and-dump for the rectangular pulse, or matched filtering with
 *  finite-pulse zero forcing for the truncated RRC. The latter solves
 *  HᵀH y = Hᵀ x by banded Cholesky. Only pulse parameters enter H. */
export function matched(iq: IQ, count: number, pulse: Pulse) {
  const { sps } = pulse
  const out = new Float64Array(2 * count)
  if (pulse.pulse === 'Rectangular' || sps === 1) {
    for (let k = 0; k < count; k++) {
      let i = 0,
        q = 0
      for (let j = 0; j < sps; j++) {
        const p = 2 * (sps * k + j)
        i += iq[p]
        q += iq[p + 1]
      }
      out[2 * k] = i / sps
      out[2 * k + 1] = q / sps
    }
    return out
  }
  const h = rootRaisedCosine(sps, pulse.rolloff)
  const first = (sps >> 1) - (h.length >> 1)
  const n = iq.length / 2
  const band = Math.floor((h.length - 1) / sps)
  const width = band + 1
  // Interior rows share the same autocorrelations. Only the edges need recomputing.
  const gram = (start: number, lag: number) => {
    const shift = lag * sps,
      stop = Math.min(h.length - shift, n - start)
    let dot = 0
    for (let j = Math.max(0, -start); j < stop; j++) dot += h[j] * h[j + shift]
    return dot
  }
  const interior = Float64Array.from({ length: width }, (_, lag) => gram(0, lag))
  const L = new Float64Array(count * width)
  for (let k = 0; k < count; k++) {
    const start = first + k * sps,
      stop = Math.min(h.length, n - start)
    let i = 0,
      q = 0
    for (let j = Math.max(0, -start); j < stop; j++) {
      const p = (start + j) * 2
      i += h[j] * iq[p]
      q += h[j] * iq[p + 1]
    }
    const row = k * width
    const boundary = start < 0 || start + h.length > n
    const span = Math.min(band, k)
    for (let lag = span; lag >= 0; lag--) {
      let g = boundary ? gram(start, lag) : interior[lag]
      const prev = row - lag * width
      for (let j = lag + 1; j <= span; j++) g -= L[row + j] * L[prev + j - lag]
      if (lag) {
        L[row + lag] = g / L[prev]
        i -= L[row + lag] * out[2 * (k - lag)]
        q -= L[row + lag] * out[2 * (k - lag) + 1]
      } else L[row] = Math.sqrt(Math.max(1e-12, g))
    }
    out[2 * k] = i / L[row]
    out[2 * k + 1] = q / L[row]
  }
  for (let k = count - 1; k >= 0; k--) {
    const j = k * 2
    const span = Math.min(band, count - k - 1)
    for (let lag = 1; lag <= span; lag++) {
      const w = L[(k + lag) * width + lag]
      out[j] -= w * out[j + lag * 2]
      out[j + 1] -= w * out[j + lag * 2 + 1]
    }
    out[j] /= L[k * width]
    out[j + 1] /= L[k * width]
  }
  return out
}
