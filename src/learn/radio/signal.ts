import type { Lab, Values, View } from '../types'
import { db } from '../../dsp/math'

const tau = Math.PI * 2
const samplesPerMs = 256

function measure(v: Values): View {
  const { frequency, amplitude, phase, second, offset, shift, span, resistance } = v
  const count = samplesPerMs * span
  const [a, b, sum, watts] = Array.from({ length: 4 }, () => new Float64Array(count + 1))
  let energy = 0,
    highest = 0
  for (let k = 0; k <= count; k++) {
    const t = k / (1000 * samplesPerMs)
    const angle = tau * (frequency * t + phase / 360)
    a[k] = amplitude * Math.sin(angle)
    b[k] = second * Math.sin(angle + tau * (shift / 360 + offset * t))
    const total = a[k] + b[k]
    // Two exactly opposite sine waves can otherwise leave a roundoff floor.
    sum[k] = Math.abs(total) < 1e-13 ? 0 : total
    highest = Math.max(highest, Math.abs(sum[k]))
    watts[k] = (1000 * sum[k] ** 2) / resistance
    // Include both endpoints for drawing. Integrate using the trapezoid rule.
    energy += watts[k] * (k === 0 || k === count ? 0.5 : 1)
  }
  const mean = energy / count
  const dx = 1 / samplesPerMs
  const envelope = 1.08 * (amplitude + second)
  const time = { xLabel: 'Time (ms)', yLabel: 'Voltage (V)', xRange: [0, span] as [number, number] }
  return {
    charts: [
      {
        title: 'Voltage over time',
        ...time,
        yRange: [-2.1, 2.1],
        series: [{ name: 'Tone A', y: a, dx, color: 'cyan', fill: true }],
      },
      {
        title: 'Two input voltages',
        ...time,
        yRange: [-2.1, 2.1],
        series: [
          { name: 'Tone A', y: a, dx, color: 'cyan' },
          { name: 'Tone B', y: b, dx, color: 'orange' },
        ],
      },
      {
        title: 'Combined voltage',
        ...time,
        yRange: [-envelope, envelope],
        series: [{ name: 'A + B', y: sum, dx, color: 'green', fill: true }],
      },
      {
        title: 'Power in the load',
        ...time,
        yLabel: 'Power (mW)',
        yRange: [0, (1000 * envelope ** 2) / resistance],
        series: [
          { name: 'Instantaneous', y: watts, dx, color: 'violet', fill: true },
          { name: 'Mean', y: [mean, mean], dx: span, color: 'yellow' },
        ],
      },
    ],
    readings: [
      { label: 'Period', value: (1000 / frequency).toFixed(3) + ' ms', color: 'cyan' },
      { label: 'Cycles shown', value: String(+((frequency * span) / 1000).toFixed(3)) },
      { label: 'Peak to peak', value: (2 * amplitude).toFixed(2) + ' V', color: 'cyan' },
      { label: 'B phase at start', value: shift + '°', color: 'orange' },
      {
        label: 'B time lead',
        value: offset === 0 ? ((shift * 1e6) / (360 * frequency)).toFixed(1) + ' µs' : 'Varies',
        color: 'orange',
      },
      { label: 'Sum peak', value: highest.toFixed(3) + ' V', color: 'green' },
      { label: 'Sum RMS', value: Math.sqrt((mean * resistance) / 1000).toFixed(3) + ' V', color: 'green' },
      { label: 'Mean power', value: mean.toFixed(3) + ' mW', color: 'yellow' },
      { label: 'Level', value: (mean === 0 ? '−∞' : db(mean).toFixed(2)) + ' dBm', color: 'yellow' },
      { label: 'B frequency', value: frequency + offset + ' Hz', color: 'orange' },
    ],
  }
}

export const signal: Lab = {
  id: 'signal',
  title: 'Signal Playground',
  description: 'Combine two voltages. Inspect their timing, the sum and the power delivered to a resistor.',
  controls: [
    {
      key: 'frequency',
      animate: true,
      label: 'Frequency',
      unit: 'Hz',
      min: 100,
      max: 2000,
      step: 50,
      initial: 800,
      group: 'Tone A',
      help: 'Cycles per second. Tone B follows this setting plus its offset.',
    },
    {
      key: 'amplitude',
      label: 'Amplitude',
      unit: 'V',
      min: 0.1,
      max: 2,
      step: 0.1,
      initial: 1.5,
      group: 'Tone A',
      help: 'Distance from zero to a crest, in volts.',
    },
    {
      key: 'phase',
      animate: true,
      label: 'Starting phase',
      unit: '°',
      min: -180,
      max: 180,
      step: 5,
      initial: 0,
      group: 'Tone A',
      help: 'Shifts both tones. Zero starts Tone A at a rising zero crossing.',
    },
    {
      key: 'second',
      animate: true,
      label: 'B amplitude',
      unit: 'V',
      min: 0,
      max: 2,
      step: 0.1,
      initial: 0.8,
      group: 'Tone B',
      help: 'Set to zero to disconnect Tone B.',
    },
    {
      key: 'shift',
      animate: true,
      label: 'B phase',
      unit: '°',
      min: -180,
      max: 180,
      step: 5,
      initial: 90,
      group: 'Tone B',
      help: 'Phase of B relative to A at time zero. Positive angles advance B.',
    },
    {
      key: 'offset',
      label: 'B offset',
      unit: 'Hz',
      min: -50,
      max: 500,
      step: 10,
      initial: 0,
      group: 'Tone B',
      help: 'Difference between B and A in cycles per second.',
    },
    {
      key: 'span',
      label: 'Time span',
      unit: 'ms',
      min: 1,
      max: 20,
      step: 1,
      initial: 5,
      group: 'Observation',
    },
    {
      key: 'resistance',
      label: 'Resistance',
      unit: 'Ω',
      min: 10,
      max: 200,
      step: 5,
      initial: 50,
      group: 'Observation',
      help: 'The sum is the voltage across this ideal resistor.',
    },
  ],
  presets: [
    { label: 'One sine wave', values: { second: 0, shift: 0 } },
    { label: 'Quarter turn', values: { amplitude: 1, second: 1, frequency: 1000 } },
    { label: 'Opposite phases', values: { second: 1.5, shift: 180 } },
    { label: 'Slow beats', values: { frequency: 1000, second: 1.5, offset: 100, shift: 0, span: 20 } },
    { label: '50 ohm load', values: { frequency: 1000, amplitude: 1, second: 0, shift: 0, span: 2 } },
  ],
  run: measure,
}
