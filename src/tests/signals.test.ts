import { describe, expect, it } from 'vitest'
import { demodulate, generate, interfere } from '../dsp/signals'
import { modulations, payloads, sources } from '../model'
import { preset, source } from '../simulation/presets'
import { binaryCode, testImage } from '../dsp/signals/codes'
import { lin, power, gaussian, rng, fft } from '../dsp/math'
import { correlation, TAU } from '../dsp/kernels'

function errors(a: Uint8Array, b: Uint8Array) {
  let errors = 0
  expect(a.length).toBe(b.length)
  for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) errors++
  return errors
}

describe('complex modem', () => {
  it.each(modulations)('%s recovers a clean burst with carrier offset and phase', (modulation) => {
    const c = preset(1)
    c.n = 16385
    Object.assign(c.signal, {
      modulation,
      offset: -24241.5,
      phase: 67,
      sps: 5,
      spreading: 13,
      payload: 'Multitone',
    })
    const tx = generate(c)
    const rx = demodulate(tx.iq, { gain: tx.gain }, c)
    expect(power(tx.iq)).toBeCloseTo(lin(c.signal.power), 10)
    if (tx.audio) {
      expect(tx.bits.length).toEqual(0)
      expect(rx.audio?.length).toBe(c.n)
      let maxError = 0
      for (let i = 0; i < c.n; i++) maxError = Math.max(maxError, Math.abs(tx.audio[i] - rx.audio![i]))
      expect(maxError).toBeLessThan(1e-9)
    } else {
      expect(tx.bits.length).toBeGreaterThan(0)
      expect(errors(tx.bits, rx.bits)).toBe(0)
      expect(rx.symbols.length).toBe(tx.symbols.length)
      if (modulation !== 'GFSK') {
        let maxError = 0
        for (let i = 0; i < tx.symbols.length; i++)
          maxError = Math.max(maxError, Math.abs(tx.symbols[i] - rx.symbols[i]))
        expect(maxError).toBeLessThan(1e-9)
      }
    }
  })
  it.each(payloads)('round-trips the %s payload', (payload) => {
    const c = preset(1)
    c.signal.payload = payload
    const tx = generate(c),
      rx = demodulate(tx.iq, tx, c)
    expect(errors(tx.bits, rx.bits)).toBe(0)
    if (payload === 'ASCII')
      expect(String.fromCharCode(parseInt(rx.bits.slice(0, 8).join(''), 2))).toBe(c.signal.text[0])
    if (payload === 'Pattern')
      expect(rx.bits.slice(0, c.signal.pattern.length).join('')).toBe(c.signal.pattern)
    if (payload === 'Image') {
      const pixels = testImage()
      for (let k = 0; k < pixels.length; k++)
        expect(parseInt(rx.bits.slice(8 * k, 8 * k + 8).join(''), 2)).toBe(pixels[k])
    }
  })
  it('recovers 64-QAM at RRC roll-off limits and singularities', () => {
    const c = preset(1)
    c.signal.modulation = '64-QAM'
    c.signal.length = c.n
    for (const rolloff of [0, 0.25, 0.5, 1]) {
      for (const sps of [2, 7, 16]) {
        Object.assign(c.signal, { sps, rolloff })
        const tx = generate(c)
        const before = tx.iq.slice()
        const rx = demodulate(tx.iq, tx, c)
        expect(errors(tx.bits, rx.bits)).toBe(0)
        expect(before.every((v, i) => v === tx.iq[i])).toBe(true)
      }
    }
  })
  it('scores no bits for an incomplete OFDM block', () => {
    const c = preset(1)
    c.signal.modulation = 'OFDM'
    const tx = generate(c)
    expect(demodulate(tx.iq.subarray(0, 150), tx, c).bits.length).toBe(0)
  })
  it('does not manufacture power from an all-zero OOK payload', () => {
    const c = preset(1)
    Object.assign(c.signal, { modulation: 'OOK', payload: 'Pattern', pattern: '00' })
    const tx = generate(c)
    expect(power(tx.iq)).toBe(0)
    expect(errors(tx.bits, demodulate(tx.iq, tx, c).bits)).toBe(0)
  })
})

describe('coherent BER in circular AWGN', () => {
  // 0.5 erfc(sqrt(Eb/N0)), at 0, 3 and 6 dB.
  const theory = [
    [0, 0.078649603525],
    [3, 0.022878407561],
    [6, 0.00238829078],
  ]
  it.each(['BPSK', 'QPSK'] as const)('%s agrees with theory within five standard errors', (modulation) => {
    const c = preset(1)
    c.seed = 1042
    c.n = 262144
    Object.assign(c.signal, { modulation, sps: 4, pulse: 'Rectangular', length: c.n })
    const tx = generate(c)
    const samplesPerBit = c.n / tx.bits.length
    const eb = power(tx.iq) * samplesPerBit
    for (const [db, expected] of theory) {
      const random = rng(0x4ba523 + db)
      const std = Math.sqrt(eb / lin(db) / 2)
      const rx = demodulate(
        tx.iq.map((v) => v + std * gaussian(random)),
        tx,
        c,
      )
      const ber = errors(tx.bits, rx.bits) / tx.bits.length
      const se = Math.sqrt((expected * (1 - expected)) / tx.bits.length)
      expect(Math.abs(ber - expected), modulation + ' at ' + db + ' dB, observed ' + ber).toBeLessThan(5 * se)
    }
  })
})

describe('independent synthetic sources', () => {
  it.each(sources)('%s meets configured full-duration JSR', (kind) => {
    const c = preset(2)
    const s = source()
    Object.assign(s, { kind, phase: 1, offset: -257, jsr: 25.5 })
    const p = power(interfere(s, c)) / power(generate(c).iq)
    expect(10 * Math.log10(p)).toBeCloseTo(25.5, 9)
  })
  it('gates in time and rotates a CW phasor from its onset', () => {
    const c = preset(1)
    const s = source()
    Object.assign(s, { kind: 'CW', jsr: 10, phase: 90, offset: c.fs / 4, start: 1, duration: 1 })
    const x = interfere(s, c)
    expect(power(x.subarray(0, 2000))).toBe(0)
    expect(power(x.subarray(4000))).toBe(0)
    expect(x[2001]).toBeCloseTo(1, 12)
    expect(x[2002]).toBeCloseTo(-1, 12)
    expect(power(x)).toBeCloseTo(1000 / c.n, 12)
    s.enabled = false
    expect(power(interfere(s, c))).toBe(0)
  })
  it('band-limited Gaussian noise is confined to discrete bins', () => {
    const c = preset(1)
    const s = source()
    Object.assign(s, { kind: 'Band-limited', bandwidth: 250000 })
    const x = fft(interfere(s, c))
    expect(power(x.subarray(2 * (c.n / 8 + 1), 2 * ((7 * c.n) / 8)))).toBeLessThan(1e-18)
  })
  it('a chirp has the specified instantaneous frequency law', () => {
    const c = preset(1)
    const s = source()
    s.kind = 'Chirp'
    const x = interfere(s, c)
    for (const k of [0, 127, 4999, 9998]) {
      const u = k * 2
      const phase = Math.atan2(x[u + 3] * x[u] - x[u + 1] * x[u + 2], x[u] * x[u + 2] + x[u + 1] * x[u + 3])
      const expected = s.sweep * ((k + 0.5) / ((c.fs * s.period) / 1000) - 0.5)
      expect((phase * c.fs) / TAU).toBeCloseTo(expected, 5)
    }
  })
  it.each(['PRNG', 'Pattern', 'MLS', 'Gold'] as const)(
    '%s sequence shifts and repeats in chips',
    (sequence) => {
      const c = preset(2)
      const s = source()
      Object.assign(s, { sequence, length: 31, repeat: true })
      const x = interfere(s, c)
      const y = interfere(s, c, 3)
      expect(x.every((v, k) => k < 8 * s.length || x[k - 8 * s.length] === v)).toBe(true)
      expect(y.subarray(0, -24).every((v, k) => v === x[k + 24])).toBe(true)
    },
  )
  it('PRNG chip position is independent of repeating; wrong seeds are unrelated', () => {
    const c = preset(2),
      s = source()
    const x = interfere(s, c),
      y = interfere(s, c, -3)
    expect(y.subarray(24).every((v, k) => v === x[k])).toBe(true)
    expect(correlation(x, interfere({ ...s, seed: s.seed + 1 }, c))).toBeLessThan(0.05)
  })
  it('verifies maximal period by visiting all nonzero register states', () => {
    for (let m = 2; m <= 17; m++) {
      const period = (1 << m) - 1
      const code = binaryCode(m, 543, false, period + m)
      const seen = new Uint8Array(period + 1)
      let state = 0
      for (let i = 0; i < code.length; i++) {
        state = ((state << 1) | +(code[i] > 0)) & period
        if (i >= m - 1) seen[state]++
      }
      expect(seen[0]).toBe(0)
      expect(seen.slice(1).every((x) => x >= 1)).toBe(true)
      expect(code.slice(0, m)).toEqual(code.slice(period))
    }
  })
})
