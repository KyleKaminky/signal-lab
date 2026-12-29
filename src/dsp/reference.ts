import type { Config, IQ, Source } from '../model'
import { add, delay, radians, rotate } from './kernels'
import { propagate, whiteNoise } from './channel'
import { interfere } from './signals'
import { lin, power } from './math'

export const pathSeed = (c: Config, source: Source) => c.seed ^ Math.imul(source.id + 1, 0x5c789d47)

// Reference generation is explicitly synthetic. The call has neither the main
// receiver's IQ nor the true interference contribution in its arguments.
export function supply(c: Config): IQ {
  const r = c.ref
  const independent = c.cancel.method === 'Reference RX' || r.model === 'Custom'
  const out = new Float64Array(2 * c.n)
  for (const source of c.sources) {
    if (!source.enabled || !source.supplied) continue
    const tx = interfere({ ...source, seed: source.seed + r.seedError }, c, r.position)
    let signal = tx
    const seed = pathSeed(c, source)
    if (independent) signal = propagate(tx, r.channel, c.fs, seed ^ 0x3b1a029).iq
    else if (r.model !== 'Direct') {
      const h = r.model === 'Channel' ? source.channel : { ...source.channel, taps: [] }
      signal = propagate(tx, h, c.fs, seed).iq
    }
    add(out, signal)
  }
  const ref = r.timing || r.ppm ? delay(out, r.timing, r.ppm) : out
  rotate(ref, Math.sqrt(lin(r.gain)), radians * r.phase, r.offset / c.fs)
  if (r.snr < 150) add(ref, whiteNoise(c.n, power(ref) / lin(r.snr), c.seed ^ 0x42478253))
  const available = Math.min(c.n, Math.max(0, Math.round((c.n * r.availability) / 100)))
  if (available < c.n) ref.fill(0, available * 2)
  return ref
}
