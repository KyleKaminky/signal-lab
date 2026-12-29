import type { Control, Lab, Values } from './types'
import * as radio from './radio'
import * as iq from './iq'
import * as cancellation from './cancellation'

export const paths = [
  { title: 'Radio signals', lessons: radio.lessons },
  { title: 'IQ & digital modulation', lessons: iq.lessons },
  { title: 'Interference & cancellation', lessons: cancellation.lessons },
]
export const labs = [...radio.labs, ...iq.labs, ...cancellation.labs]
export const lessons = paths.flatMap((p) => p.lessons)
export const pad = (n: number) => String(n).padStart(2, '0')
export function adjust(c: Control, v: number) {
  if (!Number.isFinite(v)) return c.initial
  const n = c.min + Math.round((v - c.min) / c.step) * c.step
  return Math.min(c.max, Math.max(c.min, +n.toFixed(10)))
}
export function settings(lab: Lab, base: Values = {}, query = new URLSearchParams()) {
  return Object.fromEntries(
    lab.controls.map((c) => [
      c.key,
      adjust(c, query.has(c.key) ? Number(query.get(c.key)) : (base[c.key] ?? c.initial)),
    ]),
  )
}
export function link(path: string, values: Values, from?: string) {
  const query = new URLSearchParams()
  for (const [k, v] of Object.entries(values)) query.set(k, String(v))
  if (from) query.set('from', from)
  return path + '?' + query
}
