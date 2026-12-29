import type { Config, Decisions, IQ, Modulation, Tx } from '../model'
import { lin, power } from './math'
import { radians, rotate, TAU } from './kernels'
import { payload, spreadingCode, tone } from './signals/codes'
import {
  alphabet,
  blockSize,
  despread,
  discriminator,
  fsk,
  mapBits,
  ofdm,
  sliceSymbols,
  spread,
  unprefix,
} from './signals/modems'
import { matched, shape } from './signals/pulse'
export { interfere } from './signals/interference'

function analog(mod: Modulation) {
  return mod === 'AM' || mod === 'FM' || mod === 'SSB'
}

function audioSignal(iq: IQ, c: Config) {
  const { signal: s, fs } = c
  const audio = new Float64Array(c.n)
  const multi = s.payload === 'Multitone'
  let phase = 0
  for (let k = 0; k < c.n; k++) {
    const angle = (TAU * s.tone * k) / fs
    const sample = tone(angle, multi)
    audio[k] = sample
    if (s.modulation === 'AM') iq[2 * k] = 1 + s.index * sample
    else if (s.modulation === 'FM') {
      phase += (TAU * s.deviation * sample) / fs
      iq[2 * k] = Math.cos(phase)
      iq[2 * k + 1] = Math.sin(phase)
    } else {
      iq[2 * k] = sample
      iq[2 * k + 1] = tone(angle, multi, true)
    }
  }
  return audio
}

/** Synthesize one finite burst. Only whole data symbols are scored. */
export function generate(c: Config): Tx {
  const { signal: s, n } = c
  const iq = new Float64Array(2 * n)
  const empty = new Float64Array(0)
  const tx: Tx = { iq, bits: new Uint8Array(), symbols: empty, ideal: empty, gain: 1 }
  if (analog(s.modulation)) tx.audio = audioSignal(iq, c)
  else {
    tx.ideal = alphabet(s.modulation)
    const blocks = Math.floor(n / blockSize(s))
    const count = Math.max(1, blocks) * (s.modulation === 'OFDM' ? s.subcarriers : 1)
    const bits = payload(s, count * Math.log2(tx.ideal.length / 2), c.seed)
    const symbols = mapBits(bits, tx.ideal)
    if (blocks) {
      tx.bits = bits
      tx.symbols = symbols
    }
    switch (s.modulation) {
      case 'OFDM':
        ofdm(iq, symbols, s)
        break
      case 'BFSK':
      case 'GFSK':
        fsk(iq, symbols, s, c.fs)
        break
      case 'DSSS':
        shape(iq, spread(symbols, spreadingCode(s.spreading, c.seed)), s)
        break
      default:
        shape(iq, symbols, s)
    }
  }
  // The all-zero OOK word is silent. Its calibrated nonzero decision threshold remains valid.
  tx.gain = Math.sqrt(lin(s.power) / (power(iq) || 1))
  rotate(iq, tx.gain, s.phase * radians, s.offset / c.fs)
  return tx
}

/** Coherent receiver. No transmitted data or transmitted symbol coordinates are used.
 *  Delay/gain/phase alignment for propagation belongs to the simulation engine. */
export function demodulate(iq: IQ, tx: Pick<Tx, 'gain'>, c: Config): Decisions {
  const { signal: s } = c
  const x = rotate(iq.slice(), 1 / tx.gain, -s.phase * radians, -s.offset / c.fs)
  if (analog(s.modulation)) {
    const audio =
      s.modulation === 'FM'
        ? discriminator(x, s.deviation, c.fs, 1, false)
        : Float64Array.from({ length: x.length / 2 }, (_, k) =>
            s.modulation === 'SSB' ? x[2 * k] : s.index ? (x[2 * k] - 1) / s.index : 0,
          )
    return { symbols: new Float64Array(), bits: new Uint8Array(), audio }
  }
  let symbols: IQ
  switch (s.modulation) {
    case 'OFDM':
      symbols = unprefix(x, s)
      break
    case 'BFSK':
    case 'GFSK':
      symbols = discriminator(x, s.deviation, c.fs, s.sps, true)
      break
    case 'DSSS': {
      const count = Math.floor(x.length / (2 * blockSize(s))) * s.spreading
      symbols = despread(matched(x, count, s), spreadingCode(s.spreading, c.seed))
      break
    }
    default:
      symbols = matched(x, Math.floor(x.length / (2 * s.sps)), s)
  }
  return { symbols, bits: sliceSymbols(symbols, alphabet(s.modulation)) }
}
