import { type Channel, type Config, type Source, algorithms, modulations, payloads, sources } from '../model'

export const presetNames = [
  'Clean QPSK',
  'Buried Signal',
  'Phase Mismatch',
  'Multipath',
  'ADC Saturation',
  'Random Noise',
  'Noisy Reference',
  'Moving Channel',
  'Co-Channel Communications',
  'Hardware Limitations',
]
export const channelNames = [
  'Ideal',
  'Static line of sight',
  'Indoor multipath',
  'Slow fading',
  'Moving receiver',
  'Severe multipath',
]
export function channel(index = 0): Channel {
  const path = (delay: number, gain: number, phase: number, doppler = 0) => ({ delay, gain, phase, doppler })
  const c: Channel = {
    loss: 0,
    delay: 0,
    phase: 0,
    offset: 0,
    doppler: 0,
    fading: 'None',
    k: 6,
    rate: 10,
    phaseNoise: 0,
    taps: [],
  }
  if (index === 1) Object.assign(c, { delay: 2, loss: 3, phase: 28 })
  if (index === 2) c.taps = [path(3, -4, 68), path(8, -7, -105)]
  if (index === 3) Object.assign(c, { fading: 'Rician', rate: 8 })
  if (index === 4) Object.assign(c, { doppler: 55, fading: 'Rician', rate: 24 })
  if (index === 5) c.taps = [path(1.5, -1, 80), path(6, -3, 156), path(10, -1.5, 200), path(16, -4, -70)]
  return c
}
export function source(id = 1): Source {
  return {
    id,
    kind: 'PN',
    enabled: true,
    visible: true,
    supplied: true,
    jsr: 15,
    offset: 0,
    bandwidth: 200000,
    phase: 0,
    start: 0,
    duration: 0,
    duty: 25,
    pri: 2,
    sweep: 400000,
    period: 10,
    sequence: 'PRNG',
    pattern: '11010010',
    seed: 7421 + id,
    length: 4095,
    repeat: false,
    chipRate: 250000,
    channel: channel(),
  }
}
export function preset(index: number): Config {
  const s = source()
  const c: Config = {
    fs: 1000000,
    n: 32768,
    seed: 1042,
    snr: 10,
    signal: {
      modulation: 'QPSK',
      payload: 'Random',
      text: 'THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG',
      pattern: '10110100',
      length: 8192,
      power: -10,
      offset: 0,
      phase: 0,
      deviation: 80000,
      index: 0.75,
      sps: 8,
      pulse: 'RRC',
      rolloff: 0.35,
      subcarriers: 64,
      prefix: 16,
      spreading: 8,
      tone: 1000,
    },
    sources: [s],
    channel: channel(),
    rx: {
      gain: 0,
      agc: false,
      bandwidth: 0,
      bits: 0,
      fullScale: 1,
      iqGain: 0,
      iqPhase: 0,
      dc: 0,
      compression: 0,
    },
    ref: {
      model: 'Direct',
      seedError: 0,
      position: 0,
      timing: 0,
      gain: 0,
      phase: 0,
      offset: 0,
      ppm: 0,
      snr: 150,
      availability: 100,
      channel: channel(),
    },
    cancel: {
      method: 'Known',
      stage: 'Post-ADC',
      length: 16,
      rate: 0.04,
      forgetting: 0.998,
      regularization: 0.001,
      training: 4096,
      adapt: true,
      center: 0,
      bandwidth: 200000,
    },
  }
  switch (index) {
    case 1:
      c.sources = []
      c.snr = -3
      c.cancel.method = 'None'
      break
    case 2:
    case 3:
      s.jsr = 30
      s.chipRate = 125000
      if (index === 3) c.ref.phase = 5
      break
    case 4:
      s.channel = channel(2)
      c.cancel.method = 'NLMS'
      break
    case 5:
      s.jsr = 24
      c.rx.bits = 8
      break
    case 6:
      s.kind = 'Gaussian'
      c.signal.modulation = 'BPSK'
      c.ref.seedError = 1
      c.cancel.method = 'Scalar'
      break
    case 7:
      c.signal.modulation = '16-QAM'
      c.ref.snr = 25
      c.ref.channel.phase = 29
      c.cancel.method = 'Reference RX'
      break
    case 8:
      s.channel = channel(4)
      c.cancel.method = 'NLMS'
      c.cancel.rate = 0.35
      break
    case 9:
      s.kind = 'Co-channel'
      s.jsr = 10
      s.chipRate = 125000
      s.bandwidth = 125000
      break
    case 10:
      c.rx.bits = 8
      c.rx.agc = true
      s.jsr = 30
      break
  }
  return c
}

// Imported files must be finite, plain data with bounded computation sizes.
export function validateConfig(data: unknown): Config {
  const check = (ok: boolean, key: string) => {
    if (!ok) throw new Error('Invalid setting · ' + key)
  }
  function shape(value: unknown, template: unknown, path: string) {
    if (Array.isArray(template)) {
      if (!Array.isArray(value) || value.length > 16) throw new Error('Invalid setting · ' + path)
      const item = template[0] ?? { delay: 0, gain: 0, phase: 0, doppler: 0 }
      for (let i = 0; i < value.length; ++i) shape(value[i], item, path + '[' + i + ']')
    } else if (template !== null && typeof template === 'object') {
      if (value === null || typeof value !== 'object' || Array.isArray(value))
        throw new Error('Invalid setting · ' + path)
      const proto = Object.getPrototypeOf(value)
      check(proto === Object.prototype || proto === null, path)
      const fields = Object.entries(template)
      for (const [key, t] of fields) {
        check(Object.hasOwn(value, key), path + '.' + key)
        shape((value as Record<string, unknown>)[key], t, path + '.' + key)
      }
      // Unrecognized fields could otherwise carry unbounded data into the worker.
      check(Object.keys(value).length === fields.length, path)
    } else {
      check(typeof value === typeof template, path)
      if (typeof value === 'number') check(Number.isFinite(value), path)
      if (typeof value === 'string') check(value.length <= 32768, path)
    }
  }
  shape(data, preset(4), 'config')
  const c = data as Config,
    d = c.signal,
    a = c.cancel,
    r = c.ref,
    rx = c.rx
  const range = (v: number, min: number, max: number, key: string) => check(v >= min && v <= max, key)
  const int = (v: number, min: number, max: number, key: string) =>
    check(Number.isInteger(v) && v >= min && v <= max, key)
  const seed = (v: number, key: string) => int(v, 0, 0xffffffff, key)
  const pattern = (v: string, key: string) => check(/^[01]*$/.test(v), key)
  const phase = (v: number, key: string) => range(v, -360, 360, key)
  const signed = (v: number, key: string) => range(v, -1e7, 1e7, key)
  int(c.n, 1024, 262144, 'sample count')
  int(c.fs, 8000, 10000000, 'sample rate')
  seed(c.seed, 'random seed')
  range(c.snr, -120, 150, 'SNR')

  int(d.sps, 2, 64, 'oversampling')
  int(d.length, 1, 1048576, 'payload length')
  int(d.spreading, 2, 256, 'spreading')
  check([8, 16, 32, 64, 128, 256, 512, 1024].includes(d.subcarriers), 'subcarriers')
  int(d.prefix, 0, d.subcarriers, 'cyclic prefix')
  check(modulations.includes(d.modulation), 'modulation')
  check(payloads.includes(d.payload), 'payload')
  check(['Rectangular', 'RRC'].includes(d.pulse), 'pulse')
  pattern(d.pattern, 'payload pattern')
  range(d.rolloff, 0, 1, 'roll-off')
  range(d.power, -120, 60, 'signal power')
  range(d.index, 0, 1, 'modulation index')
  range(d.deviation, 1, 5e6, 'frequency deviation')
  range(d.tone, 1, 5e6, 'tone')
  phase(d.phase, 'carrier phase')
  signed(d.offset, 'carrier offset')
  const analog = ['AM', 'FM', 'SSB'].includes(d.modulation)
  if (analog) check(['Tone', 'Multitone'].includes(d.payload), 'analog payload')
  if (['Tone', 'Multitone'].includes(d.payload)) {
    const audioRate = analog ? c.fs : 8000
    check(d.tone * (d.payload === 'Multitone' ? 2.25 : 1) < audioRate / 2, 'audio Nyquist limit')
  }
  if (['BFSK', 'GFSK', 'FM'].includes(d.modulation)) check(d.deviation < c.fs / 2, 'deviation Nyquist limit')

  check(algorithms.includes(a.method), 'algorithm')
  check(['Pre-ADC', 'Post-ADC'].includes(a.stage), 'cancellation stage')
  int(a.length, 1, a.method === 'RLS' ? 32 : 128, 'filter length')
  int(a.training, 1, c.n, 'training')
  range(a.rate, 0, 1.99, 'adaptation rate')
  range(a.regularization, 1e-9, 1, 'regularization')
  range(a.forgetting, 0.9, 1, 'forgetting factor')
  signed(a.center, 'filter center')
  // A sample-rate or duration edit may retain offsets, widths and timing
  // selected for the previous capture. Respect global editor limits here.
  range(a.bandwidth, 1, 1e7, 'filter bandwidth')

  check(['Direct', 'Channel', 'Omit taps', 'Custom'].includes(r.model), 'reference model')
  int(r.seedError, -1e7, 1e7, 'reference seed error')
  int(r.position, -131071, 131071, 'reference position')
  range(r.timing, -262144, 262144, 'reference timing')
  range(r.gain, -60, 60, 'reference gain')
  phase(r.phase, 'reference phase')
  signed(r.offset, 'reference frequency')
  range(r.ppm, -100000, 100000, 'reference clock')
  range(r.snr, -120, 150, 'reference SNR')
  range(r.availability, 0, 100, 'reference availability')

  range(rx.gain, -120, 120, 'receiver gain')
  range(rx.bandwidth, 0, 1e7, 'receiver bandwidth')
  range(rx.fullScale, 1e-5, 1e7, 'ADC full scale')
  if (rx.bits !== 0) int(rx.bits, 2, 24, 'resolution')
  range(rx.iqGain, -60, 60, 'IQ gain')
  range(rx.iqPhase, -90, 90, 'IQ phase')
  signed(rx.dc, 'DC offset')
  if (rx.compression !== 0) range(rx.compression, 1e-150, 1e5, 'compression')

  const ids = new Set<number>()
  for (const s of c.sources) {
    int(s.id, 1, 0x7fffffff, 'source ID')
    check(!ids.has(s.id), 'duplicate source ID')
    ids.add(s.id)
    check(sources.includes(s.kind), 'source kind')
    check(['PRNG', 'MLS', 'Gold', 'Pattern'].includes(s.sequence), 'sequence')
    pattern(s.pattern, 'source pattern')
    seed(s.seed, 'sequence seed')
    int(s.length, 1, 131071, 'sequence length')
    range(s.jsr, -120, 120, 'JSR')
    // An adjacent channel can start one occupied width above the carrier.
    range(s.offset, -1.2e7, 1.2e7, 'source offset')
    phase(s.phase, 'source phase')
    range(s.bandwidth, 1, 1e7, 'source bandwidth')
    range(s.chipRate, 1, 1e7, 'chip rate')
    range(s.sweep, 0, 1e7, 'sweep width')
    range(s.start, 0, 1e7, 'source start')
    range(s.duration, 0, 1e7, 'source duration')
    range(s.duty, 0, 100, 'duty cycle')
    range(s.pri, 0.0001, 1e7, 'pulse interval')
    range(s.period, 0.001, 1e7, 'sweep period')
  }
  for (const h of [c.channel, r.channel, ...c.sources.map((s) => s.channel)]) {
    check(['None', 'Rayleigh', 'Rician'].includes(h.fading), 'fading')
    range(h.loss, 0, 250, 'path loss')
    range(h.delay, 0, 262144, 'channel delay')
    phase(h.phase, 'channel phase')
    signed(h.offset, 'channel frequency')
    signed(h.doppler, 'channel Doppler')
    range(h.phaseNoise, 0, 180, 'phase noise')
    range(h.k, -120, 120, 'K factor')
    range(h.rate, 0, 1e7, 'fading rate')
    for (const t of h.taps) {
      range(t.delay, 0, 262144, 'tap delay')
      range(t.gain, -120, 120, 'tap gain')
      signed(t.phase, 'tap phase')
      signed(t.doppler, 'tap Doppler')
    }
  }
  return c
}
