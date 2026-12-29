import type { Lab, Values, View, Series, Chart } from '../types'
import { fft, rng, gaussian } from '../../dsp/math'

const tau = 2 * Math.PI
const lengths = [64, 128, 256, 512, 1024, 2048]
const factors = [1, 2, 4, 8]
const windows = ['Rectangular', 'Hann', 'Hamming', 'Blackman']

function windowAt(kind: number, u: number) {
  const c = Math.cos(tau * u)
  switch (kind) {
    case 1:
      return 0.5 - 0.5 * c
    case 2:
      return 0.54 - 0.46 * c
    case 3:
      return 0.42 - 0.5 * c + 0.08 * Math.cos(2 * tau * u)
    default:
      return 1
  }
}
function folded(f: number, rate: number) {
  // The sign is significant when the input has a phase offset.
  return f - rate * Math.round(f / rate)
}

function transform(v: Values): View {
  const { tone, level, phaseA, other, amount, rate, noise, seed } = v
  const n = lengths[v.length],
    m = n * factors[v.pad]
  const df = rate / m,
    native = rate / n
  const wave = (t: number, f = tone, s = other) =>
    level * Math.cos(tau * (t * f + phaseA / 360)) + amount * Math.cos(tau * t * s)
  const random = rng(seed)
  const x = new Float64Array(n),
    w = new Float64Array(n),
    iq = new Float64Array(m * 2)
  let gain = 0
  for (let j = 0; j < n; j++) {
    // Reduce the phase before evaluating cosines, including exact zero crossings
    // at Nyquist. Otherwise a silent record can leave a false spectral peak.
    const input = wave(1 / rate, (j * tone) % rate, (j * other) % rate)
    x[j] = (Math.abs(input) < 1e-14 ? 0 : input) + (noise ? noise * gaussian(random) : 0)
    // Periodic windows have denominator N. The FFT is taken after tapering.
    w[j] = windowAt(v.window, j / n)
    iq[j * 2] = w[j] * x[j]
    gain += w[j]
  }
  const f = fft(iq)
  const amplitude = Float64Array.from({ length: m / 2 + 1 }, (_, k) => {
    const factor = k === 0 || k === m / 2 ? 1 : 2
    return (factor * Math.hypot(f[2 * k], f[2 * k + 1])) / gain
  })
  let peak = 0
  for (let k = 1; k < amplitude.length; k++) if (amplitude[k] > amplitude[peak]) peak = k
  const max = amplitude[peak]
  // Cap only the displayed logarithmic curve. Keep linear amplitudes unaltered.
  const rel = max
    ? Float64Array.from(amplitude, (a) => Math.max(-120, 20 * Math.log10(a / max)))
    : new Float64Array(0)
  const fa = folded(tone, rate),
    fb = folded(other, rate)
  const a = Math.abs(fa),
    b = Math.abs(fb)
  let far = 0
  for (let k = 0; k < amplitude.length; k++) {
    if (Math.abs(k * df - a) < 4 * native || (amount && Math.abs(k * df - b) < 4 * native)) continue
    far = Math.max(far, amplitude[k])
  }

  const traceMs = Math.min(4, (1000 * (n - 1)) / rate)
  const preview: Series[] = [
    {
      name: 'Input',
      color: 'cyan',
      dx: traceMs / 512,
      y: Float64Array.from({ length: 513 }, (_, j) => wave((traceMs * j) / 512000)),
    },
  ]
  if (a !== tone || (amount && b !== other)) {
    preview.push({
      name: 'Folded copy',
      color: 'orange',
      dx: traceMs / 512,
      y: Float64Array.from({ length: 513 }, (_, j) => wave((traceMs * j) / 512000, fa, fb)),
    })
  }
  preview.push({
    name: 'Samples',
    color: 'yellow',
    dx: 1000 / rate,
    y: x.slice(0, Math.floor((rate * traceMs) / 1000) + 1),
    style: 'dots',
  })
  const bound = Math.max(level + amount, ...x.map(Math.abs)) * 1.15
  const spectrum: Chart = {
    title: 'One-sided spectrum',
    xLabel: 'Frequency (Hz)',
    yLabel: 'Peak (V)',
    xRange: [0, rate / 2],
    yRange: [0, Math.max(1.15, 1.1 * max)],
    series: [{ name: 'Amplitude', y: amplitude, dx: df, color: 'cyan', style: m <= 512 ? 'stems' : 'line' }],
  }
  const span = Math.min(250, rate / 4)
  const left = Math.min(rate / 2 - span * 2, Math.max(0, a - span))
  const first = Math.ceil(left / df),
    last = Math.floor((left + span * 2) / df)
  const detail = amplitude.slice(first, last + 1)
  const atB = Math.round(b / df)
  const residual = max ? far / max : 0
  return {
    charts: [
      {
        title: 'Sampling instants',
        xLabel: 'Time (ms)',
        yLabel: 'Voltage (V)',
        xRange: [0, traceMs],
        yRange: [-bound, bound],
        series: preview,
      },
      spectrum,
      {
        title: 'Near tone A',
        xLabel: 'Frequency (Hz)',
        yLabel: 'Peak (V)',
        xRange: [left, left + 2 * span],
        yRange: [0, 1.1 * max || 1],
        series: [
          {
            name: 'FFT bins',
            color: 'cyan',
            y: detail,
            x0: first * df,
            dx: df,
            style: detail.length < 110 ? 'lineDots' : 'line',
            fill: true,
          },
        ],
      },
      {
        title: 'Window weights',
        xLabel: 'Sample number',
        yLabel: 'Weight',
        xRange: [0, n],
        yRange: [0, 1.1],
        series: [{ name: windows[v.window], color: 'violet', y: w, fill: true }],
      },
      {
        title: 'Relative spectrum',
        note: max ? undefined : 'The samples are all zero. A relative level needs a nonzero peak.',
        xLabel: 'Frequency (Hz)',
        yLabel: 'Level (dB)',
        xRange: [0, rate / 2],
        yRange: [-120, 5],
        series: max ? [{ name: 'Relative to peak', color: 'cyan', y: rel, dx: df }] : [],
      },
      {
        title: 'Recorded samples',
        xLabel: 'Time (ms)',
        yLabel: 'Voltage (V)',
        xRange: [0, (1000 * n) / rate],
        yRange: [-bound, bound],
        series: [
          { name: 'Raw', color: 'blue', y: x, dx: 1000 / rate },
          { name: 'Weighted', color: 'violet', y: Float64Array.from(x, (u, j) => u * w[j]), dx: 1000 / rate },
        ],
      },
    ],
    readings: [
      { label: 'Half sample rate', value: rate / 2 + ' Hz' },
      { label: 'A after folding', value: a + ' Hz', color: 'orange' },
      { label: 'Sample interval', value: (1e6 / rate).toFixed(1) + ' µs', color: 'yellow' },
      { label: 'Highest bin', value: max ? +(peak * df).toFixed(3) + ' Hz' : '—', color: 'cyan' },
      { label: 'Peak amplitude', value: max.toFixed(3) + ' V', color: 'cyan' },
      { label: 'Record time', value: +((n * 1000) / rate).toFixed(3) + ' ms' },
      { label: 'Native spacing', value: +native.toFixed(3) + ' Hz', color: 'violet' },
      { label: 'FFT spacing', value: +df.toFixed(3) + ' Hz', color: 'cyan' },
      {
        label: 'Distant peak',
        value: !max ? '—' : (residual < 1e-6 ? 'below −120' : (20 * Math.log10(residual)).toFixed(1)) + ' dB',
        color: 'yellow',
      },
      { label: 'Cycles of A', value: +((tone * n) / rate).toFixed(3) + '' },
      { label: 'Bin near B', value: +(atB * df).toFixed(3) + ' Hz', color: 'cyan' },
      { label: 'Level there', value: amplitude[atB].toFixed(3) + ' V', color: 'cyan' },
    ],
  }
}

export const fourier: Lab = {
  id: 'fourier',
  title: 'Fourier Lab',
  description:
    'Sample a pair of tones and inspect the spectrum. Compare longer captures, zero padding and window functions.',
  controls: [
    {
      key: 'tone',
      animate: true,
      label: 'Tone A',
      unit: 'Hz',
      min: 5,
      max: 4000,
      step: 5,
      initial: 1000,
      group: 'Input',
    },
    {
      key: 'level',
      label: 'A amplitude',
      unit: 'V',
      min: 0.1,
      max: 2,
      step: 0.1,
      initial: 1,
      group: 'Input',
    },
    {
      key: 'phaseA',
      animate: true,
      label: 'A phase',
      unit: '°',
      min: -180,
      max: 180,
      step: 5,
      initial: 0,
      group: 'Input',
      help: 'Phase relative to a cosine. Zero starts at a crest and −90° at a rising zero crossing.',
    },
    {
      key: 'other',
      animate: true,
      label: 'Tone B',
      unit: 'Hz',
      min: 5,
      max: 4000,
      step: 5,
      initial: 2500,
      group: 'Input',
    },
    {
      key: 'amount',
      label: 'B amplitude',
      unit: 'V',
      min: 0,
      max: 1,
      step: 0.05,
      initial: 0.5,
      group: 'Input',
      help: 'Set to zero for a single tone.',
    },
    {
      key: 'rate',
      label: 'Sample rate',
      unit: 'Hz',
      min: 1000,
      max: 16000,
      step: 500,
      initial: 8000,
      group: 'Capture',
      help: 'Number of voltage readings taken each second.',
    },
    {
      key: 'length',
      label: 'Samples',
      options: lengths.map(String),
      min: 0,
      max: lengths.length - 1,
      step: 1,
      initial: 1,
      group: 'Capture',
      help: 'Number of acquired samples, before padding.',
    },
    {
      key: 'pad',
      label: 'FFT length',
      options: ['1×', '2×', '4×', '8×'],
      min: 0,
      max: 3,
      step: 1,
      initial: 0,
      group: 'Capture',
      help: 'Multiply the recorded length by adding zeros after the samples.',
    },
    {
      key: 'window',
      label: 'Window',
      options: windows,
      min: 0,
      max: 3,
      step: 1,
      initial: 0,
      group: 'Capture',
      help: 'Periodic weighting before the transform. Peak amplitude includes gain correction.',
    },
    {
      key: 'noise',
      label: 'Noise RMS',
      unit: 'V',
      min: 0,
      max: 0.5,
      step: 0.01,
      initial: 0,
      group: 'Noise',
      help: 'Standard deviation of additive Gaussian noise at the sampling instants.',
    },
    {
      key: 'seed',
      label: 'Noise seed',
      min: 1,
      max: 9999,
      step: 1,
      initial: 1042,
      group: 'Noise',
      when: (v) => v.noise > 0,
    },
  ],
  presets: [
    { label: 'Two clean tones', values: { tone: 1000, other: 2500 } },
    { label: 'Undersampling', values: { tone: 3000, rate: 4000, amount: 0 } },
    { label: 'Close pair', values: { tone: 1000, other: 1040, amount: 1, length: 0, pad: 3 } },
    { label: 'Halfway between bins', values: { tone: 1125, rate: 16000, length: 0, amount: 0 } },
    { label: 'Noisy record', values: { noise: 0.18, amount: 0.1, length: 3, window: 1 } },
  ],
  run: transform,
}
