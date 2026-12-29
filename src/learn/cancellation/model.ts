import { periodogram } from '../../dsp/analysis'
import { quantize } from '../../dsp/receiver'
import { db, lin } from '../../dsp/math'
import type { Config, IQ, Result } from '../../model'
import { simulate } from '../../simulation/engine'
import { preset } from '../../simulation/presets'
import type { Chart, Color, Control, Lab, Reading, Series, Values, View } from '../types'

const select = (
  key: string,
  label: string,
  options: string[],
  initial: number,
  group: string,
  help?: string,
): Control => ({
  key,
  label,
  options,
  min: 0,
  max: options.length - 1,
  step: 1,
  initial,
  group,
  help,
})
const control = (
  key: string,
  label: string,
  min: number,
  max: number,
  step: number,
  initial: number,
  unit: string,
  group: string,
  help?: string,
): Control => ({
  key,
  label,
  min,
  max,
  step,
  initial,
  unit,
  group,
  help,
})

const controls: Control[] = [
  select('source', 'Interferer', ['Chips', 'QPSK', 'Noise'], 0, 'Input'),
  control(
    'jsr',
    'Power gap',
    -20,
    30,
    1,
    15,
    'dB',
    'Input',
    'Interferer power relative to the wanted signal before propagation.',
  ),
  control(
    'offset',
    'Separation',
    0,
    300,
    5,
    0,
    'kHz',
    'Input',
    'Spacing between the two center frequencies.',
  ),
  select('chipRate', 'Chip rate', ['125 k/s', '250 k/s', '500 k/s'], 0, 'Input'),
  control(
    'seed',
    'Capture seed',
    1042,
    1092,
    1,
    1042,
    '',
    'Input',
    'Sets the message and receiver noise. The interferer has its own seed.',
  ),
  select(
    'method',
    'Method',
    ['Off', 'Subtract', 'Scalar', 'FIR', 'NLMS'],
    1,
    'Cancellation',
    'Subtract uses the supplied copy. Scalar estimates one complex correction. FIR fits several delayed copies. NLMS updates the fit at each sample.',
  ),
  control('phase', 'Phase error', -30, 30, 0.5, 0, '°', 'Reference'),
  control('gain', 'Gain error', -6, 6, 0.25, 0, 'dB', 'Reference'),
  control(
    'timing',
    'Delay error',
    -2,
    2,
    0.05,
    0,
    'samples',
    'Reference',
    'A positive value makes the reference arrive late.',
  ),
  select('seedError', 'Noise sequence', ['Same', 'Independent'], 0, 'Reference'),
  control(
    'refSnr',
    'Reference SNR',
    -10,
    60,
    1,
    40,
    'dB',
    'Reference',
    'Power of the reference relative to noise added to that reference alone.',
  ),
  select('refNoise', 'Add reference noise', ['No', 'Yes'], 0, 'Reference'),
  control(
    'echo',
    'Echo delay',
    0,
    9,
    1,
    0,
    'samples',
    'Channel',
    'Zero removes the echo. Otherwise a half-amplitude copy arrives this many samples later.',
  ),
  control(
    'drift',
    'Rotation rate',
    0,
    100,
    5,
    0,
    'Hz',
    'Channel',
    'A frequency offset in the interference path only.',
  ),
  control('length', 'Tap count', 1, 16, 1, 8, '', 'Cancellation'),
  control(
    'rate',
    'Step size',
    0.005,
    0.5,
    0.005,
    0.04,
    '',
    'Cancellation',
    'Controls how far NLMS updates its estimate after each sample. Fixed fits ignore this value.',
  ),
  select(
    'bits',
    'Resolution',
    ['Float', '4 bits', '8 bits', '12 bits', '16 bits'],
    0,
    'Receiver',
    'Float bypasses clipping and quantization. The other settings use a fixed ±1 V range.',
  ),
  select(
    'stage',
    'Subtraction',
    ['After ADC', 'Before ADC'],
    0,
    'Receiver',
    'Before ADC assumes ideal subtraction ahead of the receiver.',
  ),
  control(
    'rxGain',
    'Receiver gain',
    -30,
    0,
    1,
    0,
    'dB',
    'Receiver',
    'Voltage gain before conversion. Each converter spans −1 V to +1 V.',
  ),
]

for (const c of controls) {
  if (c.key === 'rate') c.when = (v) => v.method === 4
  if (c.key === 'length') c.when = (v) => v.method >= 3
  if (c.key === 'refSnr') c.when = (v) => !!v.refNoise
}
export const defaults = Object.fromEntries(controls.map((c) => [c.key, c.initial]))

export function toConfig(v: Values): Config {
  const p = { ...defaults, ...v }
  const c = preset(2)
  c.seed = p.seed
  const j = c.sources[0]
  j.kind = (['PN', 'Co-channel', 'Gaussian'] as const)[p.source]
  j.chipRate = [125000, 250000, 500000][p.chipRate]
  j.bandwidth = (1.35 * c.fs) / c.signal.sps
  j.jsr = p.jsr
  j.offset = p.offset * 1000
  if (p.echo > 0) j.channel.taps = [{ delay: p.echo, gain: db(0.25), phase: 60, doppler: 0 }]
  j.channel.offset = p.drift
  Object.assign(c.ref, {
    timing: p.timing,
    phase: p.phase,
    gain: p.gain,
    seedError: p.seedError,
    snr: p.refNoise ? p.refSnr : 150,
  })
  c.cancel.method = (['None', 'Known', 'Scalar', 'LS FIR', 'NLMS'] as const)[p.method]
  c.cancel.length = p.length
  c.cancel.rate = p.rate
  c.cancel.stage = p.stage ? 'Pre-ADC' : 'Post-ADC'
  c.rx.bits = [0, 4, 8, 12, 16][p.bits]
  c.rx.gain = p.rxGain
  return c
}

const value = (n: number, dp = 2) =>
  Number.isFinite(n)
    ? (Math.abs(n) < 0.5 * 10 ** -dp ? 0 : n).toFixed(dp)
    : n === Infinity
      ? '∞'
      : n === -Infinity
        ? '−∞'
        : '—'
const row = (label: string, value: string, color: Color = 'cyan'): Reading => ({ label, value, color })
function readings(r: Result): Reading[] {
  const m = r.metrics,
    w = r.weights
  const errors = Math.round(m.ber * r.after.bits.length)
  return [
    row('Input BER', value(100 * m.berBefore) + '%', 'blue'),
    row('Output BER', value(100 * m.ber) + '%'),
    row('Received gap', value(m.jsr, 1) + ' dB', 'orange'),
    row('Depth', value(m.depth, 1) + ' dB'),
    row('Wrong bits', String(errors)),
    row('Power ratio', Number(lin(m.jsr).toPrecision(4)) + '×', 'orange'),
    row('Residual gap', value(m.residual - m.signal, 1) + ' dB', 'yellow'),
    row('Fit magnitude', w.length ? value(Math.hypot(w[0], w[1]), 3) + '×' : '—', 'yellow'),
    row('Fit angle', w.length ? value((Math.atan2(w[1], w[0]) * 180) / Math.PI, 1) + '°' : '—', 'yellow'),
    row('Correlation', value(m.correlation, 3), 'violet'),
    row('Clipped', value(m.clipped, 1) + '%', 'orange'),
    row('Peak input', value(m.utilization / 100, 2) + ' V', 'blue'),
    row('First 10 dB', Number.isFinite(m.convergence) ? value(m.convergence, 3) + ' ms' : 'Never'),
    row('Output EVM', value(m.evm, 1) + '%'),
    row('Input errors', String(Math.round(m.berBefore * r.before.bits.length)), 'blue'),
    row('Tap error', value(m.channelError, 1) + ' dB'),
    row('RMS ratio', Number(Math.sqrt(lin(m.jsr)).toPrecision(3)) + '×', 'orange'),
    row('Wrong decisions', String(errors) + ' / ' + r.after.bits.length),
  ]
}

const part = (x: IQ, index: 0 | 1, n: number) =>
  Float64Array.from({ length: Math.min(n, x.length / 2) }, (_, k) => x[2 * k + index])
const i = (x: IQ, n = 56) => part(x, 0, n)
const q = (x: IQ, n = 56) => part(x, 1, n)
const stream = (name: string, color: Color, x: IQ, count = 56): Series => ({
  name,
  color,
  y: i(x, count),
  style: 'lineDots',
})
const points = (name: string, color: Color, x: IQ): Series => ({
  name,
  color,
  style: 'dots',
  x: i(x, 1024),
  y: q(x, 1024),
  opacity: 0.58,
})

function spectrum(c: Config, r: Result): Chart {
  const size = 512
  const psd = periodogram(size, c.fs, 'Hann')
  const average = (x: IQ) => {
    const power = new Float64Array(size)
    for (let m = 0; m < 16; m++) {
      const p = psd(x, Math.floor((m * (c.n - size)) / 15))
      for (let k = 0; k < size; k++) power[k] += p[k] / 16
    }
    return power.map((x) => Math.max(-130, db(x)))
  }
  const line = (name: string, color: Color, x: IQ): Series => ({
    name,
    color,
    x0: -500,
    dx: 1000 / size,
    y: average(x),
  })
  return {
    title: 'Received spectra',
    xLabel: 'Frequency (kHz)',
    yLabel: 'Power density (dB/Hz)',
    xRange: [-500, 500],
    yRange: [-110, -20],
    series: [
      line('Interferer', 'orange', r.interference),
      line('Wanted', 'green', r.clean),
      line('Noise', 'gray', r.noise),
    ],
  }
}
function constellation(r: Result, after: boolean): Chart {
  const xy = after ? r.after.symbols : r.before.symbols
  let extent = 1.6
  for (let k = 0; k < 2048; k++) extent = Math.max(extent, Math.abs(xy[k]) * 1.08)
  return {
    title: after ? 'After cancellation' : 'Before cancellation',
    xLabel: 'I',
    yLabel: 'Q',
    square: true,
    xRange: [-extent, extent],
    yRange: [-extent, extent],
    series: [
      points(after ? 'Output' : 'Input', after ? 'cyan' : 'blue', xy),
      { name: 'Ideal', color: 'green', x: i(r.tx.ideal), y: q(r.tx.ideal), style: 'cross' },
    ],
  }
}

function vectors(r: Result): Chart {
  // Normalize to the first true IQ sample. In this exercise the interference
  // is a bipolar complex sequence, so no sampled value can have zero power.
  const [a, b] = r.interference
  const p = a * a + b * b || 1
  const project = (x: IQ) => [(a * x[0] + b * x[1]) / p, (a * x[1] - b * x[0]) / p]
  const [u, v] = project(r.reference)
  const span = Math.max(1.15, Math.abs(u) * 1.15, Math.abs(v) * 1.15)
  return {
    title: 'One sample, normalized',
    xLabel: 'I',
    yLabel: 'Q',
    square: true,
    xRange: [-0.15 * span, span],
    yRange: [-0.575 * span, 0.575 * span],
    series: [
      { name: 'Actual', color: 'orange', style: 'vector', x: [1], y: [0] },
      { name: 'Reference', color: 'yellow', style: 'vector', x: [u], y: [v] },
      { name: 'Difference', color: 'cyan', style: 'lineDots', x: [u, 1], y: [v, 0] },
    ],
  }
}
function learning(r: Result): Chart {
  const finite = r.curve.map((d) => (Number.isFinite(d.depth) ? d.depth : 120))
  return {
    title: 'Cancellation through the burst',
    xLabel: 'Elapsed time (ms)',
    yLabel: 'Depth (dB)',
    xRange: [0, r.curve[r.curve.length - 1].time],
    yRange: [
      Math.min(-10, Math.floor(Math.min(...finite) - 1)),
      Math.max(30, Math.ceil(Math.max(...finite) + 1)),
    ],
    series: [
      { name: 'Depth', color: 'cyan', style: 'line', x: r.curve.map((d) => d.time), y: finite },
      { name: '10 dB', color: 'gray', x: [0, r.curve[r.curve.length - 1].time], y: [10, 10] },
    ],
    note: finite.includes(120) ? 'Exact subtraction is drawn at the 120 dB ceiling.' : undefined,
  }
}
function converter(c: Config, r: Result): Chart {
  const n = 56
  const limit = (height: number): Series => ({
    name: height > 0 ? '+1 V' : '−1 V',
    color: 'gray',
    x: [0, n - 1],
    y: [height, height],
  })
  const out = quantize(r.adc.subarray(0, n * 2), c.rx.bits, c.rx.fullScale)
  return {
    title: 'At the converter',
    xLabel: 'Sample',
    yLabel: 'I (V)',
    series: [
      limit(1),
      limit(-1),
      stream('Input', 'blue', r.adc, n),
      { name: 'Digitized', color: 'yellow', style: 'step', y: i(out.iq, n) },
    ],
  }
}
function tapChart(r: Result): Chart {
  const mag = (x: IQ) =>
    Float64Array.from({ length: x.length / 2 }, (_, j) => Math.hypot(x[2 * j], x[2 * j + 1]))
  return {
    title: 'Paths and fitted weights',
    xLabel: 'Delay (samples)',
    yLabel: 'Magnitude',
    xRange: [-0.45, Math.max(10, r.weights.length / 2 - 0.55)],
    yRange: [0, 1.12],
    series: [
      { name: 'True path', color: 'orange', style: 'stems', y: mag(r.taps) },
      { name: 'Fit', color: 'yellow', style: 'cross', y: mag(r.weights) },
    ],
  }
}
function run(v: Values): View {
  const c = toConfig(v)
  const r = simulate(c)
  const charts: Chart[] = [
    spectrum(c, r),
    constellation(r, false),
    constellation(r, true),
    {
      title: 'What the receiver keeps',
      xLabel: 'Sample',
      yLabel: 'I (relative units)',
      series: [stream('Output', 'cyan', r.recovered), stream('Wanted', 'green', r.clean)],
    },
    vectors(r),
    tapChart(r),
    learning(r),
    converter(c, r),
    {
      title: 'Which samples line up?',
      xLabel: 'Sample',
      yLabel: 'I (relative units)',
      series: [
        stream('Interferer', 'orange', r.interference, 40),
        stream('Reference', 'yellow', r.reference, 40),
      ],
    },
    {
      title: 'Paired noise samples',
      xLabel: 'True interference I',
      yLabel: 'Reference I',
      square: true,
      series: [
        {
          name: 'Sample pair',
          color: 'violet',
          x: i(r.interference, 512),
          y: i(r.reference, 512),
          style: 'dots',
          opacity: 0.5,
        },
      ],
    },
    {
      title: 'The first 80 bits',
      xLabel: 'Bit position',
      yLabel: 'Bit value',
      yRange: [-0.25, 1.25],
      series: [
        { name: 'Sent', color: 'green', style: 'step', y: r.tx.bits.slice(0, 80) },
        { name: 'Output', color: 'cyan', style: 'dots', y: r.after.bits.slice(0, 80) },
      ],
    },
    {
      title: 'What arrives',
      xLabel: 'Sample',
      yLabel: 'I (relative units)',
      series: [stream('Interferer', 'orange', r.interference), stream('Wanted', 'green', r.clean)],
    },
  ]
  return { charts, readings: readings(r) }
}

export const interference: Lab = {
  id: 'interference',
  title: 'Interference Lab',
  description:
    'Separate overlapping signals, fit a reference and compare cancellation before and after conversion.',
  controls,
  run,
  toConfig,
  presets: [
    { label: 'Shared channel', values: { source: 1, offset: 0, method: 0, jsr: 10 } },
    { label: 'Buried signal', values: { jsr: 30 } },
    { label: 'Phase mismatch', values: { jsr: 30, phase: 5 } },
    { label: 'Echo', values: { source: 2, echo: 5, method: 3, length: 6 } },
    { label: 'Moving path', values: { drift: 50, method: 4, length: 1 } },
    { label: 'Converter overload', values: { bits: 2, jsr: 24, chipRate: 1 } },
  ],
}
