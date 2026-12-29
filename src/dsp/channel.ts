import { gaussian, lin, rng } from './math'
import { TAU, radians, add, delay, rotate } from './kernels'
import type { IQ, Channel } from '../model'

export function whiteNoise(n: number, power: number, seed: number): IQ {
  const samples = new Float64Array(2 * n)
  if (power > 0) {
    const sd = Math.sqrt(power / 2)
    const random = rng(seed)
    for (let k = 0; k < samples.length; ++k) samples[k] = gaussian(random) * sd
  }
  return samples
}

// Uniformly spaced arrival angles with a random offset. Complex scattering rays
// update by a unit rotation at each sample. K is specular / diffuse power in dB.
function fading(h: Channel, fs: number, seed: number) {
  const random = rng(seed)
  const K = h.fading === 'Rician' ? lin(h.k) : 0
  const specular = Math.sqrt(K / (1 + K))
  const count = 24
  const scale = 1 / Math.sqrt((1 + K) * count)
  const x = new Float64Array(count),
    y = new Float64Array(count)
  const c = new Float64Array(count),
    s = new Float64Array(count)
  const angle = random()
  for (let j = 0; j < count; ++j) {
    const rad = TAU * random()
    x[j] = scale * Math.cos(rad)
    y[j] = scale * Math.sin(rad)
    const frequency = h.rate * Math.cos((TAU * (j + angle)) / count)
    c[j] = Math.cos((TAU * frequency) / fs)
    s[j] = Math.sin((TAU * frequency) / fs)
  }
  return (pair: Float64Array) => {
    let i = specular,
      q = 0
    for (let j = 0; j < count; ++j) {
      i += x[j]
      q += y[j]
      const tmp = c[j] * x[j] - s[j] * y[j]
      y[j] = c[j] * y[j] + s[j] * x[j]
      x[j] = tmp
    }
    pair[0] = i
    pair[1] = q
  }
}

// All taps of a path share the path's flat fading, oscillator and RF loss.
// Snapshot is the time-varying impulse response h[0,lag] at capture start.
export function propagate(input: IQ, h: Channel, fs: number, seed: number, snapshot = false) {
  const last = Math.min(
    input.length / 2 - 1,
    Math.ceil(h.delay + h.taps.reduce((d, tap) => Math.max(d, tap.delay), 0)) + 8,
  )
  const impulse = new Float64Array(snapshot ? 2 * (last + 1) : 0)
  if (snapshot) impulse[0] = 1
  const taps = delay(impulse, h.delay)
  const iq = delay(input, h.delay)
  for (const path of h.taps) {
    const amp = Math.sqrt(lin(path.gain))
    const angle = path.phase * radians
    add(iq, rotate(delay(input, h.delay + path.delay), amp, angle, path.doppler / fs))
    if (snapshot) add(taps, rotate(delay(impulse, h.delay + path.delay), amp, angle))
  }
  const amplitude = Math.sqrt(lin(-h.loss))
  const phase = h.phase * radians
  const slope = (h.offset + h.doppler) / fs
  if (h.fading === 'None' && !h.phaseNoise) {
    rotate(iq, amplitude, phase, slope)
    rotate(taps, amplitude, phase)
  } else {
    const random = rng(seed ^ 0x3841af0)
    const step = h.fading === 'None' ? undefined : fading(h, fs, seed)
    const factor = new Float64Array([1, 0])
    let oscillator = phase
    for (let k = 0; k < iq.length; k += 2) {
      if (step) step(factor)
      const re = amplitude * Math.cos(oscillator),
        im = amplitude * Math.sin(oscillator)
      const a = re * factor[0] - im * factor[1],
        b = im * factor[0] + re * factor[1]
      if (k === 0) rotate(taps, Math.hypot(a, b), Math.atan2(b, a))
      const tmp = iq[k] * a - iq[k + 1] * b
      iq[k + 1] = iq[k] * b + iq[k + 1] * a
      iq[k] = tmp
      oscillator += TAU * slope + (h.phaseNoise ? h.phaseNoise * radians * gaussian(random) : 0)
    }
  }
  return { iq, taps }
}

// Coherent direct-path synchronization only. No random fades/taps are given
// to the demodulator. Drop symbols truncated by the observation boundary.
export function align(input: IQ, h: Channel, fs: number) {
  if (!(h.loss || h.phase || h.delay || h.offset || h.doppler)) return input
  const tmp = rotate(input.slice(), Math.sqrt(lin(h.loss)), -radians * h.phase, -(h.offset + h.doppler) / fs)
  if (!h.delay) return tmp
  return delay(tmp, -h.delay).subarray(0, Math.max(0, tmp.length - 2 * Math.ceil(h.delay)))
}
