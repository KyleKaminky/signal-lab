export type IQ = Float64Array
export const modulations = [
  'BPSK',
  'QPSK',
  '8-PSK',
  '16-QAM',
  '64-QAM',
  'BFSK',
  'GFSK',
  'OOK',
  'OFDM',
  'DSSS',
  'AM',
  'FM',
  'SSB',
] as const
export const payloads = ['Random', 'ASCII', 'Pattern', 'Tone', 'Multitone', 'Image'] as const
export const sources = [
  'PN',
  'CW',
  'Multitone',
  'Gaussian',
  'Band-limited',
  'Recording',
  'Chirp',
  'Pulsed',
  'Impulse',
  'Co-channel',
  'Adjacent',
  'Wandering',
  'Colored',
] as const
export const algorithms = [
  'None',
  'Oracle',
  'Known',
  'Scalar',
  'LS FIR',
  'LMS',
  'NLMS',
  'RLS',
  'Bandpass',
  'Bandstop',
  'Notch',
  'Reference RX',
] as const
export type Algorithm = (typeof algorithms)[number]
export type Modulation = (typeof modulations)[number]
export interface Signal {
  modulation: Modulation
  payload: (typeof payloads)[number]
  text: string
  pattern: string
  length: number // bits
  power: number
  offset: number
  phase: number
  deviation: number
  index: number
  sps: number
  pulse: 'Rectangular' | 'RRC'
  rolloff: number
  subcarriers: number
  prefix: number
  spreading: number
  tone: number
}
export interface Tap {
  delay: number
  gain: number
  phase: number
  doppler: number
} // samples, dB, degrees, Hz
export interface Channel {
  loss: number
  delay: number
  phase: number
  offset: number
  doppler: number
  fading: 'None' | 'Rayleigh' | 'Rician'
  k: number
  rate: number
  phaseNoise: number
  taps: Tap[] // rms deg per sample, extra taps besides direct
}
export interface Source {
  id: number
  supplied: boolean
  enabled: boolean
  visible: boolean
  kind: (typeof sources)[number]
  jsr: number
  offset: number
  bandwidth: number
  phase: number
  start: number
  duration: number
  duty: number
  pri: number
  sweep: number
  period: number // ms except duty (%) & sweep (Hz), duration 0 = whole
  sequence: 'PRNG' | 'MLS' | 'Gold' | 'Pattern'
  pattern: string
  seed: number
  length: number
  repeat: boolean
  chipRate: number
  channel: Channel
}
export interface Receiver {
  gain: number
  agc: boolean
  bandwidth: number
  bits: number
  fullScale: number
  iqGain: number
  iqPhase: number
  dc: number
  compression: number // 0 = off for BW, bits & compression
}
export interface Reference {
  seedError: number
  position: number
  timing: number
  gain: number
  phase: number
  offset: number
  ppm: number
  snr: number
  availability: number
  model: 'Direct' | 'Channel' | 'Omit taps' | 'Custom'
  channel: Channel
} // seed delta, sequence position in chips, timing in samples, dB, degrees, Hz, ppm, dB (>=150 noiseless), %
export interface Cancel {
  method: Algorithm
  stage: 'Pre-ADC' | 'Post-ADC'
  length: number
  rate: number
  forgetting: number
  regularization: number
  training: number
  adapt: boolean
  center: number
  bandwidth: number // training in samples, filter center & width in Hz
}
export interface Config {
  fs: number
  n: number
  seed: number
  signal: Signal
  sources: Source[]
  channel: Channel
  snr: number // >=150 noiseless
  rx: Receiver
  ref: Reference
  cancel: Cancel
}
export interface Tx {
  iq: IQ
  bits: Uint8Array
  symbols: IQ
  ideal: IQ
  gain: number
  audio?: Float64Array
}
export interface Decisions {
  bits: Uint8Array
  symbols: IQ
  audio?: Float64Array
}
export interface Metrics {
  signal: number
  interference: number
  noise: number
  snr: number
  sir: number
  sinr: number
  jsr: number
  berBefore: number
  ber: number
  evmBefore: number
  evm: number
  depth: number
  residual: number
  distortion: number
  channelError: number
  correlation: number
  convergence: number
  clipped: number
  utilization: number
  quantization: number
  processing: number
} // powers & ratios dB, BER fraction, EVM/clipped/utilization %, correlation normalized magnitude, convergence & processing ms
export interface Result {
  tx: Tx
  before: Decisions
  after: Decisions
  metrics: Metrics
  clean: IQ
  composite: IQ
  cancelled: IQ
  interference: IQ
  noise: IQ
  received: IQ
  reference: IQ
  estimated: IQ
  recovered: IQ
  adc: IQ
  individual: IQ[]
  weights: IQ
  taps: IQ
  curve: { time: number; depth: number; residual: number; error: number }[] // ms, dB; taps for first active source
  warnings: string[]
}
