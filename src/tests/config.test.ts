import { describe, expect, it } from 'vitest'
import { channel, preset, presetNames, source, validateConfig } from '../simulation/presets'
import { algorithms, modulations, sources } from '../model'

function roundTrip(c: unknown) {
  return validateConfig(JSON.parse(JSON.stringify(c)))
}

describe('saved configuration boundaries', () => {
  it('imports each preset unchanged and accepts the complete option sets', () => {
    for (let i = 1; i <= presetNames.length; ++i) expect(roundTrip(preset(i))).toEqual(preset(i))
    const c = preset(4)
    for (const modulation of modulations) {
      c.signal.modulation = modulation
      c.signal.payload = ['FM', 'AM', 'SSB'].includes(modulation) ? 'Multitone' : 'Random'
      expect(roundTrip(c)).toEqual(c)
    }
    for (const kind of sources) {
      c.sources[0].kind = kind
      expect(roundTrip(c)).toEqual(c)
    }
    for (const method of algorithms) {
      c.cancel.method = method
      expect(roundTrip(c)).toEqual(c)
    }
  })

  it('keeps valid edits at limits, including stale widths after a sample-rate change', () => {
    const c = preset(4)
    c.fs = 8000
    c.n = 1024
    c.seed = 0xffffffff
    c.cancel.training = c.n
    c.cancel.regularization = 1e-9
    c.ref.channel = channel(5)
    Object.assign(c.ref, {
      position: -131071,
      timing: -262143.5,
      seedError: -1e7,
      availability: 0,
      ppm: 100000,
    })
    c.rx.bits = 24
    c.rx.fullScale = 0.00001
    c.signal.pattern = ''
    c.signal.tone = 3999
    c.signal.deviation = 3999
    c.sources = Array.from({ length: 16 }, (_, i) => source(i + 1))
    c.sources[0].offset = 11750000
    c.sources[0].seed = 0
    c.sources[1].seed = 0xffffffff
    c.sources[2].channel.taps = Array.from({ length: 16 }, (_, i) => ({
      gain: -120,
      phase: 180,
      doppler: 50,
      delay: i + 0.125,
    }))
    expect(roundTrip(c)).toEqual(c)
  })

  it('rejects malformed shapes, unknown fields, omitted fields and non-finite data', () => {
    const c = preset(4)
    for (const invalid of [
      null,
      [],
      {},
      Object.create(c),
      { ...c, extra: [] },
      { ...c, channel: null },
      { ...c, signal: { ...c.signal, pattern: undefined } },
      { ...c, sources: [null] },
      { ...c, rx: { ...c.rx, agc: 'false' } },
      { ...c, ref: { ...c.ref, gain: NaN } },
      { ...c, cancel: { ...c.cancel, added: 1 } },
      { ...c, n: Infinity },
      { ...c, channel: { ...c.channel, taps: [{ delay: 3 }] } },
      { ...c, signal: { ...c.signal, text: 'A'.repeat(32769) } },
    ])
      expect(() => validateConfig(invalid)).toThrow(/Invalid setting/)
  })

  it('checks array limits, unique source identities, and independent channel paths', () => {
    const c = preset(4)
    c.sources = Array.from({ length: 17 }, (_, i) => source(i + 1))
    expect(() => roundTrip(c)).toThrow(/sources/)
    c.sources = [source(1), source(1)]
    expect(() => roundTrip(c)).toThrow(/duplicate/)
    c.sources[1].id = 0
    expect(() => roundTrip(c)).toThrow(/source ID/)
    c.sources[1] = source(2)
    for (const h of [c.channel, c.ref.channel, c.sources[1].channel]) {
      h.taps = Array.from({ length: 17 }, () => ({ delay: 0, phase: 0, doppler: 0, gain: 0 }))
      expect(() => roundTrip(c)).toThrow(/taps/)
      h.taps = [{ delay: 0.5, phase: 45, doppler: 0, gain: 300 }]
      expect(() => roundTrip(c)).toThrow(/tap gain/)
      h.taps = []
      h.phaseNoise = -1
      expect(() => roundTrip(c)).toThrow(/phase noise/)
      h.phaseNoise = 0
    }
  })

  it('rejects invalid rates, seeds, algorithms, indices and model parameters', () => {
    const c = preset(4)
    const malformed = [
      { seed: -1 },
      { seed: 1.2 },
      { seed: 2 ** 32 },
      { fs: 7999 },
      { n: 262145 },
      { snr: -121 },
      ...[
        { power: 61 },
        { pattern: '101x' },
        { index: 2 },
        { deviation: 0 },
        { sps: 4.1 },
        { modulation: 'FM', payload: 'Random' },
        { subcarriers: 9 },
        { prefix: 65 },
        { payload: 'Multitone', tone: 2000 },
        { modulation: 'GFSK', deviation: 500000 },
      ].map((p) => ({ signal: { ...c.signal, ...p } })),
      ...[
        { id: 0.5 },
        { seed: -1 },
        { pattern: '0x' },
        { length: 1e9 },
        { kind: 'unknown' },
        { jsr: 500 },
        { bandwidth: 0 },
        { chipRate: -1 },
        { duty: 101 },
        { period: 0 },
        { pri: -1 },
        { duration: -1 },
        { sweep: -1 },
      ].map((p) => ({ sources: [{ ...c.sources[0], ...p }] })),
      ...[
        { bits: 1 },
        { bits: 24.1 },
        { fullScale: 0 },
        { bandwidth: -5 },
        { iqPhase: 99 },
        { compression: -1 },
      ].map((p) => ({ rx: { ...c.rx, ...p } })),
      ...[
        { ppm: 1e6 },
        { position: 2.4 },
        { seedError: 0.1 },
        { availability: 102 },
        { model: 'bad' },
        { snr: -121 },
      ].map((p) => ({ ref: { ...c.ref, ...p } })),
      ...[
        { method: 'RLS', length: 33 },
        { training: c.n + 1 },
        { regularization: 0 },
        { stage: 'Test' },
        { rate: 2 },
        { forgetting: 1.1 },
      ].map((p) => ({ cancel: { ...c.cancel, ...p } })),
    ]
    for (const changes of malformed)
      expect(() => roundTrip({ ...c, ...changes }), JSON.stringify(changes)).toThrow(/Invalid setting/)
  })
})
