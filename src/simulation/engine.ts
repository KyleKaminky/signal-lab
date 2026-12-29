import type { Algorithm, Config, IQ, Result } from '../model'
import { generate, interfere, demodulate } from '../dsp/signals'
import { db, lin, power } from '../dsp/math'
import { add, correlation, difference, rotate, radians } from '../dsp/kernels'
import { align, propagate, whiteNoise } from '../dsp/channel'
import { pathSeed, supply } from '../dsp/reference'
import { receive, linearFrontEnd } from '../dsp/receiver'
import { cancel, type Cancellation } from '../dsp/cancellation'
import { cancellationMetrics, normalizedError, score } from '../dsp/metrics'

function hasFixedEstimate(method: Algorithm) {
  return method === 'None' || method === 'Known' || method === 'Oracle'
}

export function simulate(c: Config): Result {
  const start = performance.now()
  const { fs, n, cancel: a, rx } = c
  const tx = generate(c)
  const clean = propagate(tx.iq, c.channel, fs, c.seed ^ 0x057abc03).iq
  const noise = whiteNoise(n, c.snr >= 150 ? 0 : lin(c.signal.power - c.snr), c.seed ^ 0x730ce59)
  const interference = new Float64Array(2 * n)
  const warnings: string[] = []
  let taps: IQ = new Float64Array(0),
    active = 0
  const individual = c.sources.map((source) => {
    if (!source.enabled) return new Float64Array(2 * n)
    const path = propagate(interfere(source, c), source.channel, fs, pathSeed(c, source), active === 0)
    add(interference, path.iq)
    if (++active === 1) taps = path.taps
    return path.iq
  })
  const reference = supply(c)
  const baseline = add(clean.slice(), noise)
  const composite = add(baseline.slice(), interference)
  const capture = receive(composite, rx, fs)
  const pre = a.stage === 'Pre-ADC'
  const input = pre ? composite : capture.iq
  let result: Cancellation
  if (a.method === 'Oracle') {
    // Only the oracle can use the known *realization*. No undoing overload,
    // compression or quantization. Compensate only linear receiver effects.
    const estimated = pre ? interference.slice() : linearFrontEnd(interference, rx, fs)
    result = { estimated, recovered: difference(input, estimated), weights: new Float64Array(0) }
  } else {
    result = cancel(input, reference, fs, { ...a, method: a.method })
  }
  const { estimated, weights } = result
  const actual = pre && a.method !== 'None' ? receive(result.recovered, rx, fs) : capture
  const recovered = pre ? actual.iq : result.recovered
  const decide = (x: IQ) => demodulate(align(x, c.channel, fs), { gain: tx.gain }, c)
  const before = decide(capture.iq),
    after = decide(recovered)
  const preScore = score(tx, before),
    postScore = score(tx, after)

  // Validation only, after receiver decisions are complete. Compare paired
  // runs with gain held fixed. For estimators linear in d at fixed x, a replay
  // on the desired input response quantifies self-cancellation exactly.
  const nonlinear = !!(rx.bits || rx.compression)
  const sensitivity = (desired: IQ) => {
    if (a.method === 'Oracle' || hasFixedEstimate(a.method)) return desired
    return cancel(desired, reference, fs, { ...a, method: a.method }).recovered
  }
  const jammer = pre
    ? interference
    : nonlinear
      ? difference(input, receive(baseline, rx, fs, capture.gain).iq)
      : linearFrontEnd(interference, rx, fs)
  const desiredBefore = pre
    ? clean
    : nonlinear
      ? difference(input, receive(add(interference.slice(), noise), rx, fs, capture.gain).iq)
      : linearFrontEnd(clean, rx, fs)
  const desiredAfter = sensitivity(desiredBefore)
  const desiredAtOutput = !pre
    ? desiredAfter
    : nonlinear
      ? difference(recovered, receive(difference(result.recovered, desiredAfter), rx, fs, actual.gain).iq)
      : linearFrontEnd(desiredAfter, rx, fs)
  const { curve, depth, residual, convergence } = cancellationMetrics(
    fs,
    jammer,
    estimated,
    result.recovered,
    desiredBefore,
    desiredAfter,
  )
  const ps = power(clean),
    pj = power(interference),
    pn = power(noise)
  if (nonlinear) warnings.push('Nonlinear receiver · fixed-gain paired differences, non-additive')
  if (pre) warnings.push('Idealized analog cancellation · before receiver impairments')
  if (active > 1) warnings.push('Impulse response · first enabled path only')
  if (!tx.audio && !after.bits.length) warnings.push('No complete data symbols in capture')
  if (
    ['LMS', 'NLMS', 'RLS', 'LS FIR', 'Scalar', 'Reference RX', 'Known'].includes(a.method) &&
    !power(reference)
  )
    warnings.push('No reference energy · cancellation bypassed')
  if (!ps) warnings.push('No desired signal energy in capture')
  if (['BFSK', 'GFSK', 'FM'].includes(c.signal.modulation) && c.signal.deviation >= fs / 2)
    warnings.push('Frequency deviation reaches Nyquist · aliased discriminator')
  const harmonic = c.signal.payload === 'Multitone' ? 2.25 : 1
  if (
    (tx.audio || ['Tone', 'Multitone'].includes(c.signal.payload)) &&
    c.signal.tone * harmonic >= (tx.audio ? fs / 2 : 4000)
  )
    warnings.push('Audio reaches Nyquist · folded tone')
  // Raw tap error has physical meaning only for a single, synchronous,
  // correctly regenerated transmit reference. Fold in static gain and phase.
  const r = c.ref
  const comparable =
    weights.length &&
    active === 1 &&
    r.model === 'Direct' &&
    a.method !== 'Reference RX' &&
    !r.seedError &&
    !r.position &&
    !r.timing &&
    !r.ppm &&
    !r.offset &&
    power(reference)
  const channelError = comparable
    ? normalizedError(taps, rotate(weights.slice(), Math.sqrt(lin(r.gain)), r.phase * radians))
    : NaN
  return {
    tx,
    before,
    after,
    clean,
    composite,
    cancelled: result.recovered,
    interference,
    noise,
    received: capture.iq,
    reference,
    estimated,
    recovered,
    adc: actual.adc,
    individual,
    weights,
    taps,
    curve,
    warnings,
    metrics: {
      signal: db(ps),
      interference: db(pj),
      noise: db(pn),
      snr: db(ps / pn),
      sir: db(ps / pj),
      sinr: db(ps / (pj + pn)),
      jsr: db(pj / ps),
      berBefore: preScore.ber,
      ber: postScore.ber,
      evmBefore: preScore.evm,
      evm: postScore.evm,
      depth,
      residual,
      convergence,
      channelError,
      distortion: normalizedError(clean, desiredAtOutput),
      correlation: correlation(reference, capture.iq),
      clipped: actual.clipped,
      utilization: actual.utilization,
      quantization: actual.quantization,
      processing: performance.now() - start,
    },
  }
}
