import type { IQ } from '../model'

// Complex Cholesky solver for causal FIR identification. Only the lower half of
// X^H X is stored. Construct its diagonals with a right-edge correction, keeping
// the finite training interval exact without building the N x L design matrix.
export function leastSquares(x: IQ, d: IQ, count: number, m: number, ridge: number): IQ {
  const A = new Float64Array(2 * m * m)
  const w = new Float64Array(2 * m)
  for (let lag = 0; lag < m; ++lag) {
    let a = 0,
      b = 0,
      u = 0,
      v = 0
    for (let n = 2 * lag; n < 2 * count; n += 2) {
      const j = n - 2 * lag
      a += x[j] * x[n] + x[j + 1] * x[n + 1]
      b += x[j] * x[n + 1] - x[j + 1] * x[n]
      u += x[j] * d[n] + x[j + 1] * d[n + 1]
      v += x[j] * d[n + 1] - x[j + 1] * d[n]
    }
    w[2 * lag] = u
    w[2 * lag + 1] = v
    for (let j = lag, k = 0; j < m && j < count; ++j, ++k) {
      const p = 2 * (j * m + k)
      A[p] = a
      A[p + 1] = b
      const r = 2 * (count - 1 - j),
        t = 2 * (count - 1 - k)
      a -= x[r] * x[t] + x[r + 1] * x[t + 1]
      b -= x[r] * x[t + 1] - x[r + 1] * x[t]
    }
  }
  // Factor and forward-substitute L y = X^H d.
  for (let j = 0; j < m; ++j) {
    const row = 2 * j * m
    let u = w[2 * j],
      v = w[2 * j + 1]
    for (let k = 0; k <= j; k++) {
      const p = row + 2 * k,
        other = 2 * k * m
      let a = A[p],
        b = A[p + 1]
      for (let t = 0; t < 2 * k; t += 2) {
        a -= A[row + t] * A[other + t] + A[row + t + 1] * A[other + t + 1]
        b -= A[row + t + 1] * A[other + t] - A[row + t] * A[other + t + 1]
      }
      if (k === j) {
        A[p] = Math.sqrt(Math.max(ridge, a + ridge))
        w[2 * j] = u / A[p]
        w[2 * j + 1] = v / A[p]
      } else {
        const diag = A[other + 2 * k]
        A[p] = a / diag
        A[p + 1] = b / diag
        u -= A[p] * w[2 * k] - A[p + 1] * w[2 * k + 1]
        v -= A[p] * w[2 * k + 1] + A[p + 1] * w[2 * k]
      }
    }
  }
  // Back-substitute L^H w = y.
  for (let j = m - 1; j >= 0; --j) {
    let u = w[2 * j],
      v = w[2 * j + 1]
    for (let k = j + 1; k < m; ++k) {
      const p = 2 * (k * m + j)
      u -= A[p] * w[2 * k] + A[p + 1] * w[2 * k + 1]
      v -= A[p] * w[2 * k + 1] - A[p + 1] * w[2 * k]
    }
    const diag = A[2 * (j * m + j)]
    w[2 * j] = u / diag
    w[2 * j + 1] = v / diag
  }
  return w
}

// Square-root information RLS. Insert each observation by complex Givens
// rotations of [R | b]. This avoids loss of Hermitian symmetry and unstable
// covariance downdates with correlated, periodic or rank-deficient references.
export function recursiveLS(weights: IQ, forgetting: number, prior: number) {
  const size = weights.length
  const row = size + 2
  const rowData = new Float64Array(row)
  const R = new Float64Array((size / 2) * row)
  const shrink = Math.sqrt(forgetting)
  for (let j = 0; j < size; j += 2) R[(j / 2) * row + j] = Math.sqrt(prior)
  const floor = Math.sqrt(prior) * 1e-6
  return (x: IQ, d: IQ, n: number) => {
    for (let j = 0; j < size && j <= n; j += 2) {
      rowData[j] = x[n - j]
      rowData[j + 1] = x[n - j + 1]
    }
    if (n + 2 < size) rowData.fill(0, n + 2, size)
    rowData[size] = d[n]
    rowData[size + 1] = d[n + 1]
    for (let j = 0; j < size; j += 2) {
      const base = (j / 2) * row
      const a = Math.max(floor, R[base + j] * shrink)
      const r = rowData[j],
        i = rowData[j + 1]
      const h = Math.sqrt(a * a + r * r + i * i)
      const cs = a / h,
        sr = r / h,
        si = i / h
      R[base + j] = h
      for (let k = j + 2; k < row; k += 2) {
        const p = base + k
        const ar = shrink * R[p],
          ai = shrink * R[p + 1]
        const br = rowData[k],
          bi = rowData[k + 1]
        R[p] = cs * ar + sr * br + si * bi
        R[p + 1] = cs * ai + sr * bi - si * br
        rowData[k] = cs * br - sr * ar + si * ai
        rowData[k + 1] = cs * bi - sr * ai - si * ar
      }
    }
    for (let j = size - 2; j >= 0; j -= 2) {
      const base = (j / 2) * row
      let u = R[base + size],
        v = R[base + size + 1]
      for (let k = j + 2; k < size; k += 2) {
        const p = base + k
        u -= R[p] * weights[k] - R[p + 1] * weights[k + 1]
        v -= R[p] * weights[k + 1] + R[p + 1] * weights[k]
      }
      weights[j] = u / R[base + j]
      weights[j + 1] = v / R[base + j]
    }
  }
}
