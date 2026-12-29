import FFT from 'fft.js'
import type { IQ } from '../model'
export type { IQ } from '../model'

// Mulberry32. Each component gets an independent generator, never Math.random().
export function rng(seed: number) {
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let z = Math.imul(state ^ (state >>> 15), state | 1)
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}
export function gaussian(random: () => number) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
}
export const db = (power: number) => 10 * Math.log10(power)
export const lin = (db: number) => 10 ** (db / 10)
export function power(x: IQ) {
  let p = 0
  for (let i = 0; i < x.length; i++) p += x[i] * x[i]
  return x.length ? (2 * p) / x.length : 0
}
const plans = new Map<number, FFT>()
export function fft(x: IQ, inverse = false): IQ {
  const n = x.length / 2
  let f = plans.get(n)
  if (!f) {
    f = new FFT(n)
    plans.set(n, f)
  }
  const out = new Float64Array(x.length)
  if (inverse) f.inverseTransform(out, x)
  else f.transform(out, x)
  return out
}
