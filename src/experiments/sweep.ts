import { algorithms, type Algorithm, type Config, type Metrics, type Source } from '../model'

// An experiment has no processing-time output. Runtime depends on the machine,
// while every other output can be reproduced by replaying the same seeds.
export const outputs = {
  ber: ['BER after', ''],
  berBefore: ['BER before', ''],
  depth: ['Cancellation depth', 'dB'],
  residual: ['Residual power', 'dB'],
  evm: ['EVM after', '%'],
  evmBefore: ['EVM before', '%'],
  convergence: ['Convergence time', 'ms'],
  channelError: ['Channel estimation error', 'dB'],
  distortion: ['Signal distortion', 'dB'],
  correlation: ['Reference correlation', ''],
  clipped: ['ADC clipped', '%'],
  utilization: ['ADC utilization', '%'],
  quantization: ['Quantization noise', 'dB'],
  sinr: ['SINR', 'dB'],
  snr: ['SNR', 'dB'],
  sir: ['SIR', 'dB'],
  jsr: ['JSR', 'dB'],
  signal: ['Signal power', 'dB'],
  interference: ['Interference power', 'dB'],
  noise: ['Noise power', 'dB'],
} as const satisfies Record<Exclude<keyof Metrics, 'processing'>, readonly [string, string]>
export type Metric = keyof typeof outputs
export const metricKeys = Object.keys(outputs) as Metric[]

type Stage = Config['cancel']['stage']
type Axis = {
  name: string
  unit: string
  range: [number, number, number]
  bounds: [number, number]
  metric: Metric
  integer?: boolean
  source?: boolean
  tip: string
  apply: (c: Config, value: number, source: Source) => void
}
export const axes: Record<string, Axis> = {
  jsr: {
    name: 'JSR',
    unit: 'dB',
    range: [-10, 30, 5],
    bounds: [-100, 100],
    metric: 'ber',
    source: true,
    tip: 'Active source power relative to the desired transmitter, before propagation.',
    apply: (_, v, s) => {
      s.jsr = v
    },
  },
  snr: {
    name: 'SNR',
    unit: 'dB',
    range: [-15, 10, 2.5],
    bounds: [-100, 150],
    metric: 'ber',
    tip: 'Desired signal to additive noise power ratio per complex sample.',
    apply: (c, v) => {
      c.snr = v
    },
  },
  phase: {
    name: 'Reference phase error',
    unit: '°',
    range: [0, 10, 1],
    bounds: [-360, 360],
    metric: 'depth',
    tip: 'Rotate the supplied interference reference.',
    apply: (c, v) => {
      c.ref.phase = v
    },
  },
  seedError: {
    name: 'Reference seed error',
    unit: '',
    range: [0, 1, 1],
    bounds: [0, 100000],
    integer: true,
    metric: 'depth',
    tip: '0 supplies matching random sequences. Positive integers offset the reference generator seed.',
    apply: (c, v) => {
      c.ref.seedError = v
    },
  },
  timing: {
    name: 'Reference timing error',
    unit: 'samples',
    range: [-1, 1, 0.2],
    bounds: [-1e6, 1e6],
    metric: 'depth',
    tip: 'Shift the reference by a fractional or integer number of samples.',
    apply: (c, v) => {
      c.ref.timing = v
    },
  },
  resolution: {
    name: 'ADC resolution',
    unit: 'bits',
    range: [4, 16, 2],
    bounds: [2, 24],
    integer: true,
    metric: 'depth',
    tip: 'Keep the full-scale voltage fixed and vary the quantizer bit depth.',
    apply: (c, v) => {
      c.rx.bits = v
    },
  },
  hardware: {
    name: 'ADC model',
    unit: '',
    range: [0, 16, 1],
    bounds: [0, 16],
    integer: true,
    metric: 'evm',
    tip: 'Compare the floating-point bypass against three quantized receivers.',
    apply: (c, v) => {
      c.rx.bits = v
    },
  },
  refSnr: {
    name: 'Reference SNR',
    unit: 'dB',
    range: [0, 60, 5],
    bounds: [-100, 150],
    metric: 'depth',
    tip: 'Noise on the synthetic reference. 150 dB disables reference noise.',
    apply: (c, v) => {
      c.ref.snr = v
    },
  },
  multipath: {
    name: 'Multipath echo gain',
    unit: 'dB',
    range: [-30, 0, 3],
    bounds: [-100, 40],
    metric: 'ber',
    source: true,
    tip: 'Gain of the first additional path on the interference channel. Adds a 3-sample echo if absent.',
    apply: (_, v, s) => {
      ;(s.channel.taps[0] ??= { gain: v, delay: 3, phase: 0, doppler: 0 }).gain = v
    },
  },
  rate: {
    name: 'Adaptation rate',
    unit: '',
    range: [0.05, 1, 0.05],
    bounds: [0, 1.99],
    metric: 'convergence',
    tip: 'LMS and NLMS step size. Other methods serve as fixed controls.',
    apply: (c, v) => {
      c.cancel.rate = v
    },
  },
  bandwidth: {
    name: 'Interference bandwidth',
    unit: 'Hz',
    range: [10000, 100000, 10000],
    bounds: [1, 1e8],
    metric: 'ber',
    source: true,
    tip: 'Use the selected source as band-limited Gaussian noise and sweep its occupied bandwidth.',
    apply: (_, v, s) => {
      s.kind = 'Band-limited'
      s.bandwidth = v
    },
  },
  length: {
    name: 'FIR length',
    unit: 'taps',
    range: [1, 31, 2],
    bounds: [1, 128],
    integer: true,
    metric: 'channelError',
    tip: 'Number of cancellation coefficients. RLS supports up to 32 taps.',
    apply: (c, v) => {
      c.cancel.length = v
    },
  },
  clock: {
    name: 'Reference clock error',
    unit: 'ppm',
    range: [-100, 100, 20],
    bounds: [-1e4, 1e4],
    metric: 'depth',
    tip: 'Reference sample clock error in parts per million.',
    apply: (c, v) => {
      c.ref.ppm = v
    },
  },
  availability: {
    name: 'Reference availability',
    unit: '%',
    range: [0, 100, 10],
    bounds: [0, 100],
    metric: 'depth',
    tip: 'Fraction of the synthetic reference available to the canceller.',
    apply: (c, v) => {
      c.ref.availability = v
    },
  },
  gain: {
    name: 'Receiver gain',
    unit: 'dB',
    range: [-40, 20, 5],
    bounds: [-100, 100],
    metric: 'clipped',
    tip: 'Set a fixed receiver gain, with AGC disabled.',
    apply: (c, v) => {
      c.rx.agc = false
      c.rx.gain = v
    },
  },
}

export interface Settings {
  axis: string
  min: number
  max: number
  step: number
  sourceId: number
  trials: number
  seed: number
  seeds: string
  methods: Algorithm[]
  compareStages: boolean
  metric: Metric
}
export interface Series {
  method: Algorithm
  stage: Stage
  label: string
}
export interface Plan {
  base: Config
  settings: Settings
  values: number[]
  series: Series[]
  seeds: number[]
  total: number
}
export interface Row {
  x: number
  t: number
  s: number
  metrics: Metrics
}
export interface Progress {
  rows: Row[]
  done: boolean
  paused?: boolean
  error?: string
  warnings?: string[]
}
export type Request = { type: 'start'; plan: Plan } | { type: 'pause' | 'resume' }

const hardware = [0, 8, 12, 16]
export function axisSettings(axis: string, c: Config) {
  let [min, max, step] = axes[axis].range
  if (axis === 'bandwidth') {
    step = Math.max(1, Math.floor(c.fs / 10))
    min = step
    max = 10 * step
  }
  let metric = axes[axis].metric
  if ((metric === 'ber' || metric === 'evm') && ['AM', 'FM', 'SSB'].includes(c.signal.modulation)) {
    metric = c.sources.some((src) => src.enabled) ? 'depth' : 'snr'
  }
  return { axis, min, max, step, metric }
}

export function defaults(c: Config): Settings {
  const source = c.sources.find((x) => x.enabled)
  let axis = source ? 'jsr' : 'snr'
  let methods: Algorithm[] = source ? [...new Set<Algorithm>(['None', c.cancel.method, 'NLMS'])] : ['None']
  let compareStages = false
  if (source) {
    if (c.ref.phase) axis = 'phase'
    else if (c.ref.seedError) axis = 'seedError'
    else if (c.ref.snr < 150) axis = 'refSnr'
    else if (c.rx.bits && c.rx.agc) axis = 'hardware'
    else if (c.rx.bits) {
      methods = [c.cancel.method]
      compareStages = true
    } else if (source.channel.taps.length) {
      axis = 'multipath'
      methods = ['Scalar', 'LS FIR', 'NLMS']
    } else if (source.channel.doppler) methods = ['Scalar', 'NLMS']
  }
  return {
    ...axisSettings(axis, c),
    sourceId: source?.id ?? -1,
    trials: 5,
    seed: c.seed,
    seeds: '',
    methods,
    compareStages,
  }
}

export function controlSeeds({ seed, seeds, trials }: Settings) {
  const isSeed = (v: number) => Number.isInteger(v) && v >= 0 && v <= 0xffffffff
  if (!Number.isInteger(trials) || trials < 1 || trials > 1000) throw Error('Choose 1–1000 trials.')
  if (!isSeed(seed) || typeof seeds !== 'string' || seeds.length > 12000)
    throw Error('Seeds must be unsigned 32-bit integers.')
  if (!seeds.trim()) return Array.from({ length: trials }, (_, i) => (seed + i) >>> 0)
  const values = seeds
    .trim()
    .split(/[\s,]+/)
    .map((v) => (/^\d+$/.test(v) ? Number(v) : NaN))
  if (values.length !== trials || !values.every(isSeed) || new Set(values).size !== trials)
    throw Error(`Enter ${trials} distinct unsigned seeds.`)
  return values
}

export function buildPlan(base: Config, settings: Settings): Plan {
  const { axis, min, max, step, methods, metric, sourceId, compareStages } = settings
  if (
    typeof axis !== 'string' ||
    typeof metric !== 'string' ||
    !Object.hasOwn(axes, axis) ||
    !Object.hasOwn(outputs, metric) ||
    typeof compareStages !== 'boolean'
  )
    throw Error('Unknown axis, output or stage.')
  if (!Number.isFinite(sourceId)) throw Error('Invalid source identifier.')
  const spec = axes[axis]
  if (spec.source && !base.sources.some((s) => s.enabled && s.id === sourceId))
    throw Error('Select an enabled interference source.')
  if (
    !Array.isArray(methods) ||
    !methods.length ||
    methods.length > algorithms.length ||
    new Set(methods).size !== methods.length ||
    !methods.every((m) => algorithms.includes(m))
  )
    throw Error('Choose one or more algorithms.')
  const [lo, hi] = spec.bounds
  if (![min, max, step].every(Number.isFinite) || min < lo || max > hi || min > max || step <= 0)
    throw Error(`Range ${lo} to ${hi}, positive step required.`)
  if (spec.integer && ![min, max, step].every(Number.isInteger))
    throw Error('Use whole numbers for this axis.')
  if ((axis === 'length' ? max : base.cancel.length) > 32 && methods.includes('RLS'))
    throw Error('RLS supports up to 32 taps.')
  if (axis === 'timing' && Math.max(Math.abs(min), Math.abs(max)) >= base.n)
    throw Error('Timing error exceeds record length.')
  if (axis === 'bandwidth' && max > base.fs) throw Error('Bandwidth exceeds sample rate.')
  const count = Math.floor((max - min) / step + 1e-9) + 1
  if (count > 501) throw Error('Maximum 501 points per sweep.')
  const values =
    axis === 'hardware'
      ? hardware
      : Array.from({ length: count }, (_, i) => Number((min + step * i).toPrecision(13)))
  if (new Set(values).size !== values.length) throw Error('Step is below numerical precision.')
  const stages: Stage[] = compareStages ? ['Pre-ADC', 'Post-ADC'] : [base.cancel.stage]
  const series = methods.flatMap((method) =>
    stages.map((stage) => ({ method, stage, label: method + (compareStages ? ' · ' + stage : '') })),
  )
  const seeds = controlSeeds(settings)
  const total = values.length * series.length * seeds.length
  if (total > 50000) throw Error('Maximum 50,000 runs. Reduce points, trials or traces.')
  return { base, settings, values, series, seeds, total }
}

// Odd stride permutes the 32-bit seed space. Avoid reuse between adjacent
// trials when a setup has consecutive source seeds. Preserve the lab's
// source realizations when replaying its original seed.
function sourceSeed(initial: number, seed: number, baseSeed: number) {
  return (initial + Math.imul(seed - baseSeed, 0x9e3779b9)) >>> 0
}

// Deterministic pairing. A given (x,t) sees exactly the same virtual transmitter,
// interference, channel and noise for every algorithm or stage in a run.
export function realization(plan: Plan, index: number) {
  const { base, settings, values, seeds, series } = plan
  const s = index % series.length
  const t = Math.floor(index / series.length) % seeds.length
  const x = Math.floor(index / (series.length * seeds.length))
  const c = structuredClone(base)
  c.seed = seeds[t]
  for (const src of c.sources) src.seed = sourceSeed(src.seed, c.seed, base.seed)
  c.cancel.method = series[s].method
  c.cancel.stage = series[s].stage
  axes[settings.axis].apply(c, values[x], c.sources.find((src) => src.id === settings.sourceId)!)
  return { s, t, x, c }
}

export function valueText(axis: string, v: number) {
  return axis === 'hardware' ? (v === 0 ? 'Float' : v + '-bit') : String(+v.toPrecision(8))
}

export function numberText(v: number) {
  if (v === Infinity) return '+∞'
  if (v === -Infinity) return '−∞'
  if (!Number.isFinite(v)) return '—'
  return v === 0
    ? '0'
    : Math.abs(v) < 0.001 || Math.abs(v) >= 10000
      ? v.toExponential(2)
      : String(+v.toPrecision(4))
}

const t975 = [
  NaN,
  12.706,
  4.303,
  3.182,
  2.776,
  2.571,
  2.447,
  2.365,
  2.306,
  2.262,
  2.228,
  2.201,
  2.179,
  2.16,
  2.145,
  2.131,
  2.12,
  2.11,
  2.101,
  2.093,
  2.086,
  2.08,
  2.074,
  2.069,
  2.064,
  2.06,
  2.056,
  2.052,
  2.048,
  2.045,
  2.042,
]
export interface Stat {
  n: number
  total: number
  mean: number
  low: number
  high: number
  sd: number
}
export function summarize(values: number[], metric: Metric): Stat {
  // Exclude undefined values, e.g. non-convergence. Exact infinities are
  // meaningful for some dB quantities and must not be reported as finite.
  const observed = values.filter((v) => !Number.isNaN(v))
  const n = observed.length,
    df = n - 1
  const constant = n > 0 && observed.every((v) => v === observed[0])
  const mean = constant ? observed[0] : observed.reduce((sum, v) => sum + v, 0) / n
  const sd = n > 1 ? Math.sqrt(observed.reduce((sum, v) => sum + (v - mean) ** 2, 0) / df) : NaN
  const z = 1.95996398454
  const critical =
    t975[df] ?? z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df ** 2)
  const half = sd > 0 ? (critical * sd) / Math.sqrt(n) : NaN
  const bounded = metric === 'ber' || metric === 'berBefore' || metric === 'correlation'
  return {
    n,
    total: values.length,
    mean,
    sd,
    low: bounded ? Math.max(0, mean - half) : mean - half,
    high: bounded ? Math.min(1, mean + half) : mean + half,
  }
}
export function aggregate(plan: Plan, rows: Row[], metric: Metric) {
  const grid = plan.series.map(() => plan.values.map(() => [] as number[]))
  for (const row of rows) grid[row.s][row.x].push(row.metrics[metric])
  return grid.map((series) => series.map((cell) => summarize(cell, metric)))
}

export function csv(plan: Plan, rows: Row[], metric: Metric) {
  const stats = aggregate(plan, rows, metric)
  const strings = [
    [
      'axis',
      'axis_value',
      'axis_unit',
      'algorithm',
      'stage',
      'trial',
      'seed',
      ...plan.base.sources.map((s) => 'source_' + s.id + '_seed'),
      ...metricKeys,
      metric + '_mean',
      metric + '_n',
      metric + '_ci95_low',
      metric + '_ci95_high',
    ].join(','),
  ]
  for (const { x, s, t, metrics } of rows) {
    const summary = stats[s][x]
    const { method, stage } = plan.series[s]
    const values = [
      plan.settings.axis,
      plan.values[x],
      axes[plan.settings.axis].unit,
      method,
      stage,
      t + 1,
      plan.seeds[t],
      ...plan.base.sources.map((src) => sourceSeed(src.seed, plan.seeds[t], plan.base.seed)),
      ...metricKeys.map((k) => metrics[k]),
      summary.mean,
      summary.n,
      summary.low,
      summary.high,
    ]
    strings.push(values.map((v) => (Number.isNaN(v) ? '' : v)).join(','))
  }
  return strings.join('\r\n') + '\r\n'
}
