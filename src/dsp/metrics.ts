import type { Decisions, IQ, Result, Tx } from '../model'
import { db } from './math'

export function score(tx: Tx, rx: Decisions) {
  let goodPower = 0,
    errorPower = 0,
    errors = 0
  const count = Math.min(tx.bits.length, rx.bits.length)
  for (let n = 0; n < count; ++n) errors += tx.bits[n] ^ rx.bits[n]
  for (let n = 0; n < Math.min(tx.symbols.length, rx.symbols.length); ++n) {
    goodPower += tx.symbols[n] ** 2
    errorPower += (tx.symbols[n] - rx.symbols[n]) ** 2
  }
  return { ber: errors / count, evm: goodPower ? 100 * Math.sqrt(errorPower / goodPower) : NaN }
}

export function normalizedError(truth: IQ, estimate: IQ) {
  let p = 0,
    e = 0
  for (let k = 0; k < Math.max(truth.length, estimate.length); ++k) {
    p += (truth[k] ?? 0) ** 2
    e += ((truth[k] ?? 0) - (estimate[k] ?? 0)) ** 2
  }
  return p ? db(e / p) : NaN
}

// Account for the attenuation of the desired signal at the cancellation stage.
// Only penalize loss. Amplifying a desired component must not boost the score.
function retained(before: IQ, after: IQ) {
  if (before === after) return 1
  let p = 0,
    re = 0,
    im = 0
  for (let j = 0; j < before.length; j += 2) {
    re += before[j] * after[j] + before[j + 1] * after[j + 1]
    im += before[j] * after[j + 1] - before[j + 1] * after[j]
    p += before[j] ** 2 + before[j + 1] ** 2
  }
  return p ? Math.min(1, (re * re + im * im) / (p * p)) : NaN
}

export function cancellationMetrics(
  fs: number,
  jammer: IQ,
  estimated: IQ,
  output: IQ,
  desiredBefore: IQ,
  desiredAfter: IQ,
) {
  const gain = retained(desiredBefore, desiredAfter)
  const depthDB = (p: number, e: number) => (p > 0 ? db((gain * p) / e) : NaN)
  const curve: Result['curve'] = []
  const step = 2 * Math.max(32, Math.ceil(jammer.length / (2 * 192)))
  let sumInput = 0,
    sumResidual = 0,
    convergence = NaN,
    above = 0
  for (let start = 0; start < jammer.length; start += step) {
    const end = Math.min(jammer.length, start + step)
    let input = 0,
      residual = 0,
      error = 0
    for (let k = start; k < end; ++k) {
      input += jammer[k] ** 2
      residual += (jammer[k] - estimated[k]) ** 2
      error += output[k] ** 2
    }
    const length = (end - start) / 2
    sumInput += input
    sumResidual += residual
    const depth = depthDB(input, residual)
    curve.push({ time: (500 * end) / fs, depth, residual: db(residual / length), error: db(error / length) })
    above = depth >= 10 ? above + 1 : 0
    if (above === 3 && Number.isNaN(convergence)) convergence = curve[curve.length - 3].time
  }
  return {
    depth: depthDB(sumInput, sumResidual),
    residual: db((sumResidual * 2) / jammer.length),
    curve,
    convergence,
  }
}
