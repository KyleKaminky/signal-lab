import { TAU, bandFilter, difference } from './kernels'
import { power } from './math'
import { leastSquares, recursiveLS } from './regression'
import type { Cancel, IQ } from '../model'

export type Practical = Omit<Cancel, 'method'> & { method: Exclude<Cancel['method'], 'Oracle'> }
export interface Cancellation {
  estimated: IQ
  recovered: IQ
  weights: IQ
}
export const conventional = (a: Cancel) =>
  a.method === 'Bandpass' || a.method === 'Bandstop' || a.method === 'Notch'

export function filter(x: IQ, a: Cancel, fs: number): IQ {
  const width = Math.min(0.999999, Math.max(1e-8, a.bandwidth / fs))
  const center = a.center / fs
  if (a.method === 'Bandpass' || a.method === 'Bandstop') {
    return bandFilter(x, center, width, a.length, a.method === 'Bandstop')
  }
  if (a.method !== 'Notch') throw new Error('Filter type required')
  // One complex zero and a colocated pole. Scale to unity at the anti-center
  // frequency, with the specified full width between half-power points.
  const y = new Float64Array(x.length)
  const t = Math.tan((Math.PI * width) / 2)
  const r = (1 - t) / (1 + t),
    g = (1 + r) / 2
  const c = Math.cos(TAU * center),
    s = Math.sin(TAU * center)
  let i = 0,
    q = 0
  for (let n = 0; n < x.length; n += 2) {
    y[n] = g * x[n] + i * c - q * s
    y[n + 1] = g * x[n + 1] + i * s + q * c
    i = r * y[n] - g * x[n]
    q = r * y[n + 1] - g * x[n + 1]
  }
  return y
}

// No access to the simulation, its configuration or a hidden ground-truth
// signal. Each estimator gets only the observed input, synthetic reference,
// sample rate and algorithm controls. Oracle subtraction lives in engine.ts.
export function cancel(d: IQ, x: IQ, fs: number, a: Practical): Cancellation {
  if (x.length !== d.length) throw new Error('Reference and capture lengths must match')
  const { method, length: m } = a
  if ((method as string) === 'Oracle') throw new Error('Oracle is isolated from practical estimators')
  const empty = new Float64Array(0)
  if (conventional(a)) {
    const recovered = filter(d, a, fs)
    return { recovered, estimated: difference(d, recovered), weights: empty }
  }
  if (method === 'Known') {
    return { estimated: x.slice(), recovered: difference(d, x), weights: new Float64Array([1, 0]) }
  }
  const estimated = new Float64Array(d.length)
  const px = power(x)
  if (method === 'None' || !px) return { recovered: d.slice(), estimated, weights: empty }
  if (m < 1 || m > 128 || (method === 'RLS' && m > 32)) throw new Error('Invalid FIR length')
  const nTrain = Math.min(d.length / 2, a.training)
  const ridge = px * a.regularization
  const adapt = method === 'LMS' || method === 'NLMS' || method === 'RLS'
  const weights = adapt
    ? new Float64Array(2 * m)
    : leastSquares(x, d, nTrain, method === 'Scalar' ? 1 : m, ridge)
  const update = method === 'RLS' ? recursiveLS(weights, a.forgetting, ridge) : undefined
  for (let n = 0; n < d.length; n += 2) {
    let i = 0,
      q = 0,
      e = 0
    const last = Math.min(n + 2, weights.length)
    for (let k = 0; k < last; k += 2) {
      const r = x[n - k],
        j = x[n - k + 1]
      i += weights[k] * r - weights[k + 1] * j
      q += weights[k] * j + weights[k + 1] * r
      e += r * r + j * j
    }
    if (!(Math.abs(i) + Math.abs(q) < 1e100))
      throw new Error(method + ' diverged. Reduce adaptation rate or increase regularization.')
    estimated[n] = i
    estimated[n + 1] = q
    if (!adapt || (!a.adapt && n >= 2 * nTrain)) continue
    if (update) update(x, d, n)
    else {
      const mu = a.rate / (ridge + (method === 'NLMS' ? e : m * px))
      const u = mu * (d[n] - i),
        v = mu * (d[n + 1] - q)
      for (let k = 0; k < last; k += 2) {
        weights[k] += u * x[n - k] + v * x[n - k + 1]
        weights[k + 1] += v * x[n - k] - u * x[n - k + 1]
      }
    }
  }
  return { recovered: difference(d, estimated), estimated, weights }
}
