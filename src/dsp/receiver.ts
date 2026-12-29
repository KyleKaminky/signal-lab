import type { IQ, Receiver } from '../model'
import { bandFilter, radians, rotate } from './kernels'
import { db, lin, power } from './math'

export function linearFrontEnd(iq: IQ, rx: Receiver, fs: number): IQ {
  const out = rx.bandwidth > 0 && rx.bandwidth < fs ? bandFilter(iq, 0, rx.bandwidth / fs, 101) : iq.slice()
  if (rx.iqGain || rx.iqPhase) {
    const gain = Math.sqrt(lin(rx.iqGain))
    const a = gain * Math.cos(rx.iqPhase * radians),
      b = gain * Math.sin(rx.iqPhase * radians)
    for (let n = 0; n < out.length; n += 2) out[n + 1] = a * out[n + 1] + b * out[n]
  }
  return out
}

// A uniform symmetric mid-rise ADC. There are precisely 2^bits reconstruction
// levels. Saturation is counted by IQ pair, granular error by in-range component.
export function quantize(adc: IQ, bits: number, fullScale: number) {
  const iq = new Float64Array(adc.length)
  const step = (2 * fullScale) / 2 ** bits
  const max = fullScale - step / 2
  let peak = 0,
    clipped = 0,
    err = 0,
    valid = 0
  for (let n = 0; n < adc.length; n += 2) {
    let overloaded = false
    for (let j = n; j < n + 2; ++j) {
      const x = adc[j]
      peak = Math.max(peak, Math.abs(x))
      if (!bits) iq[j] = x
      else if (Math.abs(x) > fullScale) {
        iq[j] = x < 0 ? -max : max
        overloaded = true
      } else {
        iq[j] = Math.min(max, (Math.floor(x / step) + 0.5) * step)
        err += (iq[j] - x) ** 2
        ++valid
      }
    }
    if (overloaded) ++clipped
  }
  return {
    iq,
    clipped: (200 * clipped) / adc.length,
    utilization: (100 * peak) / fullScale,
    quantization: bits ? db((2 * err) / valid) : -Infinity,
  }
}

export function receive(iq: IQ, rx: Receiver, fs: number, fixedGain?: number) {
  const adc = linearFrontEnd(iq, rx, fs)
  let gain = fixedGain ?? Math.sqrt(lin(rx.gain))
  if (rx.agc && fixedGain === undefined) {
    // Block AGC, nominal 9.5 dB of headroom above complex RMS.
    const rms = Math.sqrt(power(adc))
    if (rms > 0) gain = rx.fullScale / (3 * rms)
  }
  for (let n = 0; n < adc.length; n += 2) {
    let i = adc[n] * gain + rx.dc
    let q = adc[n + 1] * gain
    if (rx.compression > 0) {
      const g = 1 / Math.sqrt(1 + (i * i + q * q) / rx.compression ** 2)
      i *= g
      q *= g
    }
    adc[n] = i
    adc[n + 1] = q
  }
  const result = quantize(adc, rx.bits, rx.fullScale)
  rotate(result.iq, 1 / gain, 0)
  return { ...result, adc, gain }
}
