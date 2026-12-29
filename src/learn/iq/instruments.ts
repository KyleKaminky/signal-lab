import { add, radians, rotate } from '../../dsp/kernels'
import { db, fft, lin } from '../../dsp/math'
import { periodogram } from '../../dsp/analysis'
import { whiteNoise } from '../../dsp/channel'
import { score } from '../../dsp/metrics'
import { demodulate, generate } from '../../dsp/signals'
import { preset } from '../../simulation/presets'
import type { IQ } from '../../model'
import type { Lab, Series, Values, View } from '../types'

function coordinates(x: IQ, count = x.length / 2) {
  return {
    x: Float64Array.from({ length: count }, (_, k) => x[k * 2]),
    y: Float64Array.from({ length: count }, (_, k) => x[k * 2 + 1]),
  }
}

const number = (n: number) => (Math.abs(n) < 0.0005 ? 0 : n).toFixed(3)
const signed = (n: number) => (n > 0 ? '+' : '') + n
const Fs = 128
// One second of data, exact integer cycles. Include the repeated endpoint only
// on the time plot. In particular, never send that duplicate through the FFT.
function spectrum(x: IQ) {
  const bins = fft(x.subarray(0, 2 * Fs))
  const magnitudes = Float64Array.from({ length: 37 }, (_, i) => {
    const k = 2 * ((Fs + i - 18) % Fs)
    return Math.hypot(bins[k], bins[k + 1]) / Fs
  })
  return { x0: -18, y: magnitudes }
}

function phasor(v: Values): View {
  const { amplitude, phase, tone, tune, reference, cursor, projection } = v
  const x = new Float64Array(2 * (Fs + 1))
  for (let i = 0; i < x.length; i += 2) x[i] = 1
  const incoming = rotate(x, amplitude, phase * radians, tone / Fs)
  const mixed = rotate(incoming.slice(), 1, -reference * radians, -tune / Fs)
  const point = coordinates(mixed)
  const i = point.x[cursor],
    q = point.y[cursor]
  const angle = Math.atan2(q, i) / radians
  const frame = projection ? mixed.map((v, k) => (k % 2 ? 0 : v)) : mixed
  const outputSpectrum = spectrum(frame)
  const peaks = Array.from(outputSpectrum.y, (value, k) => (value > 1e-9 ? signed(k - 18) : '')).filter(
    Boolean,
  )
  const radius = Array.from({ length: 129 }, (_, n) => (2 * Math.PI * n) / 128)
  const circle: Series = {
    name: 'Unit circle',
    color: 'gray',
    opacity: 0.5,
    x: radius.map(Math.cos),
    y: radius.map(Math.sin),
  }
  const limit = Math.max(1.25, amplitude * 1.2)
  return {
    charts: [
      {
        title: 'IQ plane',
        xLabel: 'I',
        yLabel: 'Q',
        square: true,
        xRange: [-limit, limit],
        yRange: [-limit, limit],
        series: [
          circle,
          { name: 'I', color: 'cyan', x: [0, i], y: [0, 0] },
          { name: 'Q', color: 'orange', x: [i, i], y: [0, q] },
          { name: 'Sample', color: 'green', style: 'vector', x: [0, i], y: [0, q] },
        ],
      },
      {
        title: 'One second of samples',
        xLabel: 'Sample index',
        yLabel: 'Amplitude',
        marker: { x: cursor },
        xRange: [0, 128],
        yRange: [-limit, limit],
        series: [
          { name: 'I', color: 'cyan', y: point.x },
          { name: 'Q', color: 'orange', y: point.y },
        ],
      },
      {
        title: projection ? 'Spectrum of I alone' : 'Spectrum of I and Q',
        xLabel: 'Frequency (Hz)',
        yLabel: 'Magnitude',
        xRange: [-18, 18],
        yRange: [0, limit],
        series: [{ name: projection ? 'I alone' : 'IQ', color: 'cyan', style: 'stems', ...outputSpectrum }],
      },
      {
        title: 'Frequency translation',
        xLabel: 'Frequency (Hz)',
        yLabel: 'Magnitude',
        xRange: [-18, 18],
        yRange: [0, limit],
        series: [
          { name: 'Input', color: 'violet', style: 'stems', ...spectrum(incoming) },
          { name: 'Mixed IQ', color: 'green', style: 'stems', ...spectrum(mixed) },
        ],
        note: 'Both traces use complex samples. Matching frequencies put the two stems in the same place.',
      },
    ],
    readings: [
      { label: 'I', value: number(i), color: 'cyan' },
      { label: 'Q', value: number(q), color: 'orange' },
      { label: 'Length', value: number(Math.hypot(i, q)), color: 'green' },
      { label: 'Angle', value: +angle.toFixed(2) + '°' },
      { label: 'Elapsed', value: +((1000 * cursor) / Fs).toFixed(3) + ' ms' },
      { label: 'Output', value: signed(tone - tune) + ' Hz', color: 'green' },
      { label: 'Spectrum lines', value: peaks.length ? peaks.join(', ') + ' Hz' : 'None', color: 'cyan' },
      { label: 'Peak magnitude', value: number(Math.max(...outputSpectrum.y)) },
    ],
  }
}

export const iq: Lab = {
  id: 'iq',
  title: 'IQ Lab',
  description:
    'Follow a rotating sample, compare its two coordinates and tune a receiver to shift a tone to zero hertz.',
  controls: [
    {
      key: 'cursor',
      animate: true,
      label: 'Sample',
      min: 0,
      max: 128,
      step: 1,
      initial: 16,
      help: '128 samples per second. The last point repeats the first.',
      group: 'Inspection',
    },
    {
      key: 'tone',
      label: 'Input frequency',
      unit: 'Hz',
      min: -8,
      max: 8,
      step: 1,
      initial: 1,
      group: 'Tone',
    },
    { key: 'amplitude', label: 'Amplitude', min: 0.1, max: 2, step: 0.1, initial: 1, group: 'Tone' },
    {
      key: 'phase',
      label: 'Start angle',
      unit: '°',
      min: -180,
      max: 180,
      step: 5,
      initial: 0,
      group: 'Tone',
    },
    {
      key: 'tune',
      label: 'Tuning',
      unit: 'Hz',
      min: -8,
      max: 8,
      step: 1,
      initial: 0,
      group: 'Receiver',
      help: 'Subtract this reference frequency from the input tone.',
    },
    {
      key: 'reference',
      label: 'Reference angle',
      unit: '°',
      min: -180,
      max: 180,
      step: 5,
      initial: 0,
      group: 'Receiver',
      help: 'Subtract a constant phase from the input.',
    },
    {
      key: 'projection',
      label: 'Spectrum input',
      min: 0,
      max: 1,
      step: 1,
      initial: 0,
      options: ['IQ', 'I alone'],
      group: 'Inspection',
      help: 'Affects the single spectrum only. The other views keep both coordinates.',
    },
  ],
  presets: [
    { label: 'One turn', values: {} },
    { label: 'Clockwise', values: { tone: -2 } },
    { label: 'Mirror peaks', values: { tone: 5, projection: 1 } },
    { label: 'Tuned to DC', values: { tone: 6, tune: 6, phase: 45 } },
    { label: 'Slow drift', values: { tone: 7, tune: 6, phase: 15 } },
  ],
  run: phasor,
}

const formats = ['BPSK', 'QPSK', '16-QAM', '64-QAM'] as const
const perSymbol = [1, 2, 4, 6]
const count = 1024
const symbolRate = 1000

function txSpectrum(x: IQ, fs: number) {
  const n = 1024,
    psd = periodogram(n, fs, 'Hann'),
    bins = new Float64Array(n)
  let frames = 0
  for (let k = 0; k + n <= x.length / 2; k += n / 2) {
    const p = psd(x, k)
    for (let j = 0; j < n; j++) bins[j] += p[j]
    frames++
  }
  return { x0: -fs / 2000, dx: fs / (1000 * n), y: bins.map((p) => db(Math.max(1e-14, p / frames))) }
}

// Model the residual calibration error explicitly after the known transmitter
// gain. The lab reference receiver deliberately does not remove this rotation.
function link(v: Values): View {
  const { format, sps, seed, level, noise, rotation, pulse, rolloff, position } = v
  const c = preset(1)
  c.n = count * sps
  c.fs = symbolRate * sps
  c.seed = seed
  c.signal.modulation = formats[format]
  c.signal.sps = sps
  c.signal.pulse = pulse ? 'RRC' : 'Rectangular'
  c.signal.rolloff = rolloff
  c.signal.power = 0
  c.signal.length = count * perSymbol[format]
  const tx = generate(c)
  const x = rotate(tx.iq.slice(), 1, rotation * radians)
  // Unit average signal power. Over one symbol the discrete-time energy is sps.
  if (noise) add(x, whiteNoise(c.n, sps / lin(level), seed ^ 0x2cb829))
  const rx = demodulate(x, tx, c)
  const { evm } = score(tx, rx)
  const bps = perSymbol[format]
  let errors = 0
  const cumulative = Uint32Array.from({ length: count + 1 }, (_, s) => {
    if (s) for (let j = 0; j < bps; j++) errors += tx.bits[(s - 1) * bps + j] ^ rx.bits[(s - 1) * bps + j]
    return errors
  })
  const label = (bits: Uint8Array) => bits.subarray((position - 1) * bps, position * bps).join('')
  const waveform = coordinates(tx.iq, sps * 16 + 1)
  const observed = coordinates(rx.symbols)
  const target = coordinates(tx.ideal)
  const extent = Math.max(1.55, Math.ceil(Math.max(...rx.symbols.map(Math.abs)) * 10 + 1) / 10)
  const selected = position - 1
  const match = label(tx.bits) === label(rx.bits)
  const style = pulse ? 'line' : 'step'
  let gap = Infinity
  for (let k = 1; k < target.x.length; k++)
    for (let j = 0; j < k; j++)
      gap = Math.min(gap, Math.hypot(target.x[k] - target.x[j], target.y[k] - target.y[j]))
  return {
    charts: [
      {
        title: 'Symbol constellation',
        square: true,
        xLabel: 'I',
        yLabel: 'Q',
        xRange: [-extent, extent],
        yRange: [-extent, extent],
        series: [
          { name: 'Received', color: 'cyan', style: 'dots', ...observed, opacity: 0.6 },
          { name: 'Ideal', color: 'green', style: 'cross', ...target },
          {
            name: 'Selected',
            color: 'yellow',
            style: 'vector',
            x: [0, observed.x[selected]],
            y: [0, observed.y[selected]],
          },
        ],
      },
      {
        title: 'Transmitted samples',
        xLabel: 'Time (ms)',
        yLabel: 'Amplitude',
        xRange: [0, 16],
        marker: { x: position - 0.5 },
        series: [
          { name: 'I', color: 'cyan', style, y: waveform.x, dx: 1 / sps },
          { name: 'Q', color: 'orange', style, y: waveform.y, dx: 1 / sps },
        ],
      },
      {
        title: 'Bit errors so far',
        xLabel: 'Symbols checked',
        yLabel: 'Wrong bits',
        xRange: [0, count],
        yRange: [0, Math.max(1, Math.ceil(errors * 1.08))],
        series: [{ name: 'Errors', color: 'orange', style: 'step', y: cumulative, fill: true }],
      },
      {
        title: 'Transmitted spectrum',
        xLabel: 'Frequency (kHz)',
        yLabel: 'Power density (dB/Hz)',
        yRange: [-100, -20],
        series: [{ name: 'Transmit power', color: 'green', ...txSpectrum(tx.iq, c.fs) }],
        note: 'Hann window, 1,024 bins. Power below −100 dB/Hz falls outside the display.',
      },
    ],
    readings: [
      { label: 'Sent bits', value: label(tx.bits), color: 'green' },
      { label: 'Decoded bits', value: label(rx.bits), color: match ? 'cyan' : 'orange' },
      { label: 'Bits / symbol', value: String(bps) },
      { label: 'Bit rate', value: bps + ' kb/s' },
      { label: 'Bit errors', value: String(errors), color: errors ? 'orange' : 'green' },
      { label: 'Bits checked', value: String(tx.bits.length) },
      {
        label: 'BER',
        value: ((errors * 100) / tx.bits.length).toFixed(3) + '%',
        color: errors ? 'orange' : 'green',
      },
      { label: 'RMS EVM', value: evm.toFixed(2) + '%', color: 'cyan' },
      { label: 'Closest spacing', value: number(gap) },
      { label: 'Symbol rate', value: '1 kBd' },
      { label: 'Ideal RRC width', value: pulse ? +(1 + rolloff).toFixed(2) + ' kHz' : '—' },
    ],
  }
}

export const modulation: Lab = {
  id: 'modulation',
  title: 'Modulation Lab',
  description:
    'Send 1,024 symbols through a noisy link. Inspect one decision, count errors and measure the spectrum of the transmitted pulse.',
  controls: [
    {
      key: 'format',
      label: 'Modulation',
      min: 0,
      max: 3,
      step: 1,
      initial: 1,
      options: [...formats],
      group: 'Transmitter',
    },
    {
      key: 'position',
      label: 'Symbol',
      min: 1,
      max: 16,
      step: 1,
      initial: 1,
      group: 'Transmitter',
      help: 'Inspect one of the first 16 symbols.',
    },
    {
      key: 'seed',
      label: 'Seed',
      min: 1,
      max: 500,
      step: 1,
      initial: 74,
      group: 'Transmitter',
      help: 'Determines the bits and the noise samples.',
    },
    {
      key: 'noise',
      label: 'Noise',
      min: 0,
      max: 1,
      step: 1,
      initial: 1,
      options: ['Off', 'On'],
      group: 'Receiver',
    },
    {
      key: 'level',
      label: 'Symbol SNR',
      unit: 'dB',
      min: 0,
      max: 24,
      step: 1,
      initial: 12,
      when: (v) => !!v.noise,
      group: 'Receiver',
      help: 'Energy per symbol divided by the noise spectral density, Es/N₀.',
    },
    {
      key: 'rotation',
      label: 'Phase error',
      unit: '°',
      min: -180,
      max: 180,
      step: 5,
      initial: 0,
      group: 'Receiver',
      help: 'An uncompensated rotation. Timing is exact.',
    },
    {
      key: 'pulse',
      label: 'Pulse',
      min: 0,
      max: 1,
      step: 1,
      initial: 0,
      options: ['Rectangle', 'RRC'],
      group: 'Pulse shaping',
    },
    {
      key: 'rolloff',
      label: 'Roll-off',
      min: 0.1,
      max: 1,
      step: 0.05,
      initial: 0.35,
      when: (v) => !!v.pulse,
      group: 'Pulse shaping',
    },
    {
      key: 'sps',
      label: 'Samples per symbol',
      min: 4,
      max: 16,
      step: 2,
      initial: 8,
      group: 'Pulse shaping',
      help: 'Sets the sample rate. Symbol rate stays at 1,000 symbols/s.',
    },
  ],
  presets: [
    { label: 'QPSK in noise', values: {} },
    { label: 'Binary link', values: { format: 0, noise: 0 } },
    { label: 'Phase slip', values: { rotation: 90, noise: 0 } },
    { label: 'Dense constellation', values: { format: 3, level: 21 } },
    { label: 'Shaped pulse', values: { format: 1, pulse: 1, rolloff: 0.25, noise: 0 } },
  ],
  run: link,
}
