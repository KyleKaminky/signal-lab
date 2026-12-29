import { rng } from '../math'
import type { Signal } from '../../model'

/** Galois-field feedback masks for right-shift Fibonacci registers of order 2..21.
 *  Tap 0 is the output bit. Every nonzero state has period 2^order - 1. */
const masks = [0, 0, 3, 3, 3, 5, 3, 3, 0x1d, 0x11, 9, 5, 0x53, 0x1b, 0x2b, 3, 0x2d, 9, 0x27, 0x27, 9, 5]

export function codeOrder(length: number, gold: boolean) {
  const m = Math.min(21, Math.max(2, Math.ceil(Math.log2(length + 1))))
  return gold && !(m & 1) ? m + 1 : m
}

/** A Gold code uses a preferred pair: for odd order, decimation by 2^1+1 = 3. */
export function binaryCode(order: number, seed: number, gold: boolean, count: number) {
  const mask = masks[order]
  if (!mask || (gold && !(order & 1))) throw Error('Unsupported sequence order')
  const random = rng(seed)
  const period = 2 ** order - 1
  let a = 1 + Math.floor(random() * period)
  let b = 1 + Math.floor(random() * period)
  const next = (state: number) => {
    let parity = state & mask
    parity ^= parity >> 4
    parity ^= parity >> 2
    parity ^= parity >> 1
    return (state >>> 1) | ((parity & 1) << (order - 1))
  }
  const code = new Int8Array(count)
  for (let i = 0; i < count; i++) {
    code[i] = (a ^ (gold ? b : 0)) & 1 ? 1 : -1
    a = next(a)
    if (gold) b = next(next(next(b)))
  }
  return code
}

export function spreadingCode(length: number, seed: number) {
  return binaryCode(codeOrder(length, false), seed ^ 0x45dff21a, false, length)
}

export function patternBits(pattern: string) {
  return Uint8Array.from(Array.from(pattern.replace(/[^01]/g, '') || '0', Number))
}

/** Grayscale resolution target: bullseye, diagonal bar, ramp and paired line patterns. */
export function testImage(): Uint8Array {
  const image = new Uint8Array(16 * 16)
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = Math.hypot(x - 4, y - 4)
      let level = 0
      if (y >= 12) level = 17 * x
      else if (y >= 9) level = (x + (y === 10 ? 1 : 0)) % 2 ? 255 : 0
      else if (x <= 8) level = r < 1.5 ? 255 : r < 3 ? 16 : r < 4.5 ? 230 : 64
      else level = (y + x) % 7 < 3 ? 255 : 32
      image[y * 16 + x] = level
    }
  }
  return image
}

export function tone(phase: number, multi: boolean, quadrature = false) {
  const a = quadrature ? -Math.PI / 2 : 0
  return multi
    ? (Math.cos(phase + a) + Math.cos(1.5 * phase + a) + Math.cos(2.25 * phase + a)) / 3
    : Math.cos(phase + a)
}

/** Payloads are serialized MSB first. A short payload repeats across the burst. */
export function payload(signal: Signal, count: number, seed: number) {
  const bits = new Uint8Array(count)
  const length = Math.max(1, Math.floor(signal.length))
  const kind = signal.payload
  const random = rng(seed ^ 0x12e768f4)
  const pattern = patternBits(signal.pattern)
  let bytes: Uint8Array | undefined
  if (kind === 'Image') bytes = testImage()
  if (kind === 'ASCII') {
    bytes = Uint8Array.from(Array.from(signal.text || '\0', (ch) => ch.charCodeAt(0) & 127))
  }
  let pcm = 0
  for (let i = 0; i < count; i++) {
    if (i >= length) bits[i] = bits[i - length]
    else if (kind === 'Random') bits[i] = random() < 0.5 ? 0 : 1
    else if (kind === 'Pattern') bits[i] = pattern[i % pattern.length]
    else if (bytes) bits[i] = (bytes[(i >>> 3) % bytes.length] >> (7 - (i & 7))) & 1
    else {
      if (!(i & 7)) {
        const phase = (2 * Math.PI * signal.tone * (i >>> 3)) / 8000
        pcm = Math.round(127.5 * (1 + tone(phase, kind === 'Multitone')))
      }
      bits[i] = (pcm >> (7 - (i & 7))) & 1
    }
  }
  return bits
}
