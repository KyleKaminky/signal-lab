import { describe, expect, test } from 'vitest'
import { simulate } from '../simulation/engine'
import { channel, preset, source } from '../simulation/presets'
import { cancel, filter } from '../dsp/cancellation'
import { propagate, whiteNoise } from '../dsp/channel'
import { delay, difference, rotate, TAU } from '../dsp/kernels'
import { db, lin, power } from '../dsp/math'
import { normalizedError } from '../dsp/metrics'
import { quantize, receive } from '../dsp/receiver'
import type { IQ } from '../model'

const signalToError = (expected: IQ, actual: IQ) => -normalizedError(expected, actual)

function tone(n: number, cycles: number) {
  const x = new Float64Array(2 * n)
  for (let k = 0; k < n; ++k) x[2 * k] = 1
  return rotate(x, 1, 0, cycles)
}

describe('channels, synchronization and scoring', () => {
  test('integer delay, phase, attenuation, and a relative echo', () => {
    const impulse = new Float64Array(64)
    impulse[0] = 1
    const h = channel()
    h.delay = 3
    h.loss = 20
    h.phase = 90
    h.taps = [{ delay: 2, gain: -20, phase: -90, doppler: 0 }]
    const path = propagate(impulse, h, 1e6, 7, true)
    const expected = new Float64Array(64)
    expected[7] = 0.1
    expected[10] = 0.01
    expect(signalToError(expected, path.iq)).toBeGreaterThan(260)
    expect(signalToError(expected, path.taps)).toBeGreaterThan(260)
  })

  test('fractional sample timing and clock mismatch track complex tone phase', () => {
    const x = tone(8192, 0.05)
    const expected = rotate(tone(8192, 0.05 * 1.0001), 1, -TAU * 0.05 * 2.375)
    const actual = delay(x, 2.375, 100)
    expect(signalToError(expected.slice(32, -32), actual.slice(32, -32))).toBeGreaterThan(50)
  })

  test('coherent timing and carrier compensation score only complete symbols', () => {
    const c = preset(2)
    c.channel = { ...channel(1), delay: 13.5, phase: 73, doppler: 70, offset: -6000 }
    c.snr = 150
    const r = simulate(c)
    expect(r.after.bits.length).toBe(2 * Math.floor((c.n - 14) / c.signal.sps))
    expect(r.metrics.ber).toBe(0)
    expect(r.metrics.evm).toBeLessThan(1)
    c.channel.delay = c.n
    const empty = simulate(c)
    expect(empty.after.bits.length).toBe(0)
    expect(empty.metrics.ber).toBeNaN()
    expect(empty.metrics.evm).toBeNaN()
  })

  test('AWGN and fading are deterministic, changing the seed changes noise and path', () => {
    const c = preset(8)
    c.channel.fading = 'Rayleigh'
    c.channel.phaseNoise = 0.5
    const a = simulate(c),
      b = simulate(c)
    for (const key of ['clean', 'noise', 'recovered', 'reference', 'weights', 'interference'] as const) {
      expect(power(difference(a[key], b[key]))).toBe(0)
    }
    const changed = simulate({ ...c, seed: c.seed + 1 })
    expect(power(difference(a.clean, changed.clean))).toBeGreaterThan(0)
    expect(power(difference(a.noise, changed.noise))).toBeGreaterThan(0)
    expect(power(difference(a.reference, changed.reference))).toBe(0)
    expect(power(difference(a.interference, changed.interference))).toBeGreaterThan(0)
  })
})

describe('ADC and receiver model', () => {
  test('mid-rise levels, overload by complex pair, input peak and ideal bypass', () => {
    const input = new Float64Array([-3, -0.25, 0.45, 0.95, 1.2, 1.7, 0, -1])
    const adc = quantize(input, 2, 1)
    expect([...adc.iq]).toEqual([-0.75, -0.25, 0.25, 0.75, 0.75, 0.75, 0.25, -0.75])
    expect(adc.clipped).toBe(50)
    expect(adc.utilization).toBe(300)
    const ideal = quantize(input, 0, 1)
    expect(ideal.iq).toEqual(input)
    expect(ideal.clipped).toBe(0)
    expect(ideal.quantization).toBe(-Infinity)
  })

  test.each([4, 8, 12, 14, 16])('%i-bit quantization noise agrees with complex Δ²/6', (bits) => {
    const samples = Float64Array.from({ length: 524288 }, (_, i) => (i + 0.5) / 262144 - 1)
    const q = quantize(samples, bits, 1)
    expect(new Set(q.iq).size).toBe(2 ** bits)
    expect(Math.abs(q.quantization - db((2 / 2 ** bits) ** 2 / 6))).toBeLessThan(0.08)
  })

  test('AGC, I/Q imbalance, DC, and smooth saturation operate at ADC input', () => {
    const rx = preset(1).rx
    const pair = new Float64Array([3, 4])
    rx.agc = true
    const measured = receive(pair, rx, 1e6)
    expect(power(measured.adc)).toBeCloseTo(1 / 9, 10)
    expect(signalToError(pair, measured.iq)).toBeGreaterThan(280)
    Object.assign(rx, { agc: false, iqGain: 20, iqPhase: 90, dc: 5 })
    const uncompressed = receive(pair, rx, 1e6)
    expect(uncompressed.adc[0]).toBe(8)
    expect(uncompressed.adc[1]).toBeCloseTo(30)
    rx.compression = 2
    expect(Math.sqrt(power(receive(pair, rx, 1e6).adc))).toBeLessThan(2)
  })

  test('idealized analog subtraction prevents clipping that DSP cannot undo', () => {
    const c = preset(5)
    const post = simulate(c)
    c.cancel.stage = 'Pre-ADC'
    const pre = simulate(c)
    expect(post.metrics.clipped).toBeGreaterThan(90)
    expect(pre.metrics.clipped).toBe(0)
    expect(post.metrics.ber).toBeGreaterThan(0.3)
    expect(pre.metrics.ber).toBe(0)
    expect(post.metrics.berBefore).toBe(pre.metrics.berBefore)
    expect(post.warnings.some((s) => s.includes('Nonlinear'))).toBe(true)
  })
})

describe('reference isolation and cancellation', () => {
  test('known and oracle subtraction restore the exact same noisy baseline', () => {
    const c = preset(2)
    const base = simulate({ ...c, sources: [] })
    const known = simulate(c)
    expect(known.metrics.jsr).toBeCloseTo(30, 9)
    expect(signalToError(base.recovered, known.recovered)).toBeGreaterThan(260)
    c.cancel.method = 'Oracle'
    c.ref.seedError = 15
    c.sources[0].channel = channel(5)
    c.sources.push({ ...source(2), kind: 'Chirp', supplied: false })
    c.rx.bandwidth = c.fs / 2
    c.rx.iqPhase = 4
    const oracle = simulate(c),
      filteredBase = simulate({ ...c, sources: [] })
    expect(signalToError(filteredBase.recovered, oracle.recovered)).toBeGreaterThan(240)
    expect(oracle.metrics.ber).toBe(filteredBase.metrics.ber)
  })

  test('known phase error follows |1 - exp(jφ)|² and wrong seeds leave strong residuals', () => {
    const c = preset(3)
    const r = simulate(c)
    expect(r.metrics.depth).toBeCloseTo(-db(4 * Math.sin((c.ref.phase * Math.PI) / 360) ** 2), 9)
    c.ref.phase = 0
    c.ref.seedError = 1
    const wrong = simulate(c)
    expect(wrong.metrics.depth).toBeLessThan(-2)
    expect(wrong.metrics.ber).toBeGreaterThan(0.25)
    c.ref.seedError = 0
    c.ref.position = 7
    expect(simulate(c).metrics.depth).toBeLessThan(-2)
  })

  test('regenerated reference handles full channel, missing paths, partial record, excluded source', () => {
    const c = preset(4)
    c.cancel.method = 'Known'
    c.ref.model = 'Channel'
    c.sources[0].channel.fading = 'Rician'
    c.sources[0].channel.phaseNoise = 1
    expect(simulate(c).metrics.depth).toBe(Infinity)
    c.ref.model = 'Omit taps'
    expect(simulate(c).metrics.depth).toBeLessThan(8)
    c.sources[0].channel = channel()
    c.ref.availability = 50
    expect(simulate(c).metrics.depth).toBeCloseTo(db(2), 9)
    c.ref.availability = 100
    c.sources.push({ ...source(2), supplied: false, jsr: -3 })
    const result = simulate(c)
    expect(result.metrics.residual).toBeCloseTo(c.signal.power - 3, 9)
    expect(result.individual.length).toBe(2)
  })

  test.each(['Known', 'Scalar', 'LS FIR', 'Reference RX', 'LMS', 'NLMS', 'RLS'] as const)(
    '%s cannot use withheld interference observations',
    (method) => {
      const c = preset(2)
      c.n = 4096
      c.cancel.method = method
      c.sources[0].supplied = false
      const r = simulate(c)
      expect(power(r.reference)).toBe(0)
      expect(power(r.estimated)).toBe(0)
      expect(power(difference(r.recovered, r.received))).toBe(0)
      expect(r.metrics.depth).toBe(0)
    },
  )

  test('the practical estimator rejects oracle access at the type and runtime boundaries', () => {
    const c = preset(4)
    const r = simulate(c)
    // @ts-expect-error Oracle has no representable mode in the estimator API
    expect(() => cancel(r.received, r.reference, c.fs, { ...c.cancel, method: 'Oracle' })).toThrow('isolated')
    const standalone = cancel(r.received, r.reference, c.fs, { ...c.cancel, method: 'NLMS' })
    expect(power(difference(standalone.estimated, r.estimated))).toBe(0)
    expect(power(difference(standalone.recovered, r.recovered))).toBe(0)
  })

  test('a fitted complex scalar corrects static reference gain and phase', () => {
    const c = preset(3)
    c.cancel.method = 'Scalar'
    c.ref.phase = 69
    c.ref.gain = -5
    const fitted = simulate(c)
    expect(fitted.metrics.channelError).toBeLessThan(-30)
    expect(fitted.metrics.depth).toBeGreaterThan(30)
    c.cancel.method = 'Known'
    expect(simulate(c).metrics.channelError).toBeGreaterThan(-4)
  })

  test('noisy secondary receiver gives measurable but finite improvement', () => {
    const c = preset(7)
    const noisy = simulate(c)
    expect(noisy.metrics.depth).toBeGreaterThan(15)
    expect(noisy.metrics.depth).toBeLessThan(30)
    expect(noisy.metrics.ber).toBeLessThan(noisy.metrics.berBefore)
    c.ref.snr = 0
    expect(simulate(c).metrics.depth).toBeLessThan(10)
  })
})

describe('channel estimation, convergence and filtering', () => {
  test.each(['LMS', 'NLMS', 'RLS', 'LS FIR'] as const)(
    '%s estimates a complex multipath channel',
    (method) => {
      const c = preset(4)
      const a = { ...c.cancel, method, length: 12, rate: 0.15, training: 4096, adapt: false }
      const h = channel(2)
      h.phase = 67
      const x = whiteNoise(8192, lin(3), 419)
      const observed = propagate(x, h, c.fs, 94, true)
      const result = cancel(observed.iq, x, c.fs, a)
      expect(signalToError(observed.taps, result.weights)).toBeGreaterThan(90)
      const holdout = result.recovered.slice(2 * a.training)
      expect(db(power(observed.iq) / power(holdout))).toBeGreaterThan(90)
      if (method !== 'LS FIR') {
        expect(power(result.recovered.slice(0, 32))).toBeGreaterThan(power(holdout))
        const changed = observed.iq.slice()
        changed.fill(1, 2 * a.training)
        const check = cancel(changed, x, c.fs, a)
        expect(power(difference(result.weights, check.weights))).toBe(0)
      }
    },
  )

  test('FIR bandpass and bandstop separate tones without group-delay bias', () => {
    const c = preset(1)
    c.cancel.length = 101
    c.cancel.bandwidth = 100000
    c.cancel.center = 150000
    const inside = tone(1024, 0.15),
      outside = tone(1024, -0.15)
    const mix = inside.map((v, i) => v + outside[i])
    for (const [method, expected] of [
      ['Bandpass', inside],
      ['Bandstop', outside],
    ] as const) {
      const y = filter(mix, { ...c.cancel, method }, c.fs)
      expect(signalToError(expected.slice(128, -128), y.slice(128, -128))).toBeGreaterThan(65)
    }
    expect(power(filter(inside, { ...c.cancel, method: 'Notch' }, c.fs).slice(256))).toBeLessThan(1e-18)
  })

  test('removing both desired and interference does not earn a positive rejection score', () => {
    const c = preset(2)
    c.cancel.method = 'Bandstop'
    c.cancel.bandwidth = c.fs
    const r = simulate(c)
    expect(r.metrics.depth).toBeLessThan(0)
    expect(r.metrics.distortion).toBeGreaterThan(-1)
  })
})
