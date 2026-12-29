# Channel, receiver and cancellation model

All quantities come from finite simulated captures. Each IQ array alternates real and imaginary components in double precision. Complex power is the mean of squared magnitudes. Power in dB uses one squared unit as its reference. A level of −10 dB gives an RMS complex amplitude of approximately 0.316. These numbers do not imply an impedance or calibration in dBm.

## Propagation

For each transmitter, the received path at sample n is

    v[n] = a F[n] exp(j θ[n]) Σₖ bₖ exp(j 2π fₖ n/Fs) x[n − d − dₖ]

- The direct path has b₀ = 1, d₀ = 0 and f₀ = 0. Extra paths use the relative voltage coefficient bₖ = 10^(gainₖ/20) exp(j phaseₖ), excess delay dₖ in samples and additional Doppler fₖ in Hz.
- The loss factor is a = 10^(−loss/20). With unity antenna gains, the free-space calculator uses loss = 20 log₁₀(4π distance × frequency / c) for a far-field line of sight. The editor limits loss to its supported range. No frequency-dependent absorption or polarization effects are modeled.
- θ starts at the specified path phase. Each step adds 2π(carrier offset + common Doppler)/Fs and an independent Gaussian phase increment with the specified RMS in degrees. Phase inputs convert to radians internally.
- Integer delays use zero padding. Fractional delays use a 16-point Lanczos interpolation stencil normalized for unit DC gain. Sample clock error ε in ppm evaluates the waveform at n(1 + ε × 10⁻⁶) − delay. An ideal fractional delay has infinite support. Expect larger approximation errors near Nyquist and capture boundaries.
- F = 1 for an unfaded path. Rayleigh fading uses 24 equal-power complex rays with independent uniform initial phases and arrival angles evenly spaced around a random angular offset. Each ray rotates at its rate times the cosine of its arrival angle. Rician fading adds a deterministic ray with power K/(K+1) and scales the diffuse power to 1/(K+1), with K converted from dB. A finite sum of rays approximates the Gaussian process. A single short realization may differ substantially from its ensemble mean. Echoes share their transmitter's flat fading factor.
- The displayed impulse response samples the first active interferer's channel at the start of the record. It includes all represented delays. It does not include receiver hardware.

The desired and interfering transmitters have independent channel seeds. Only enabled sources contribute to the sum. Their configured JSR values apply at the transmitter over the source generation interval. The measured JSR uses the actual composite interference after propagation across the entire observation. Partial time overlap, path loss, coherent addition, multipath and fading can change that ratio.

Complex AWGN is generated once at the summing point. Its target power is 10^((configured signal power − configured SNR)/10), with independent I and Q at half that variance. Values at or above 150 dB disable the noise. This convention holds receiver noise fixed when the desired path is attenuated. Realized noise power and SNR fluctuate between seeds.

## Receiver

Write s, j and n for the independently retained desired, interference and thermal noise contributions. The untreated receiver observes d = s + j + n. Its conversion Fg consists of these ordered operations.

1. Optional baseband low-pass filtering uses a centered, 101-tap Blackman-windowed sinc normalized at DC. The setting is the full two-sided bandwidth. The finite transition band and zero-padded boundaries affect short records.
2. I/Q imbalance maps Q to 10^(gain error/20) × (Q cos φ + I sin φ). I is unchanged.
3. Fixed voltage gain g is 10^(gain/20). Automatic gain control instead sets the full-scale level divided by three times the complex RMS of this record. This is a block setting without attack or release dynamics.
4. Add the real DC voltage to I. Optional compression maps z to z / √(1 + |z|²/A²), with A the soft limit.
5. The **ADC input** array contains the resulting voltages before clipping or quantization. The amplitude histogram pools I and Q component voltages. Utilization is the largest absolute component as a percentage of full scale, so it can exceed 100%.
6. A b-bit converter has 2^b symmetric mid-rise levels over [−V,V], with step Δ = 2V/2^b. Each in-range component maps to Δ(floor(x/Δ) + ½), capped at V − Δ/2. Outside the range it saturates to the nearest endpoint level. A complex sample counts as clipped when either component exceeds full scale. Exact zero maps to +Δ/2. The reported granular noise is twice the mean squared in-range component error in dB at the ADC. It is undefined when every component clips. Floating-point mode bypasses saturation and quantization.
7. Divide by g to refer output IQ back to the input. Gain still changes clipping, compression, quantization and input-referred DC.

The **received** trace is the untreated receiver output Fg(d). **Pre-ADC** cancellation is an idealized operation on d ahead of the whole receiver. Hardware, including AGC, then runs on its residual. **Post-ADC** cancellation operates on Fg(d). The ADC trace and receiver statistics always reflect the chosen operating point. Before-cancellation decisions always use the untreated receiver.

The coherent demodulator is given nominal pulse timing, signal scale, transmitter frequency and phase, direct-path delay, static loss, common frequency offset and common Doppler. The engine derotates, rescales and advances by the known delay. It excludes incomplete trailing symbols from comparison. It has no equalizer for unknown taps, phase noise, fading or nonlinearities. The receiver does not use transmitted decisions to detect symbols.

## Supplying interference knowledge

Only sources explicitly marked for supply enter the synthetic reference. The reference generator independently synthesizes each waveform from its declared parameters. A seed delta changes stochastic content. A position delta shifts PN chips or a simulated recording's sample origin. These controls have no effect on a deterministic sinusoid lacking such a parameter.

- **TX waveform** uses the generated waveform before propagation.
- **Exact channel** explicitly regenerates the modeled path with the same channel seed, including its time variation. This is privileged model knowledge.
- **Omit echoes** uses that path without its extra taps.
- **Independent** and **Reference RX** use a separate simulated linear receiver path with its own fading and phase-noise seeds. Each supplied source passes through this configured model. This branch assumes ideal floating-point capture.

After summation, fractional timing, clock, gain, phase and frequency errors act on the reference. Its added AWGN is calibrated to the reference's measured power. Availability keeps the leading percentage of samples and zeros the remainder. No generator state inference, signal collection or synchronization search occurs.

## Estimators

The estimator entry point in `src/dsp/cancellation.ts` has four arguments, consisting of observed IQ d, supplied reference x, sample rate and algorithm settings. It has no channel realization, payload or true interference input. Oracle subtraction is implemented separately in `src/simulation/engine.ts`.

- **None** preserves the untreated receiver.
- **Oracle** subtracts the exact contribution j before analog conversion, or the linear receiver response to j at the digital input. It cannot invert lost samples after compression, clipping or quantization.
- **Known waveform** subtracts x with no fitting. With a static phase error φ only, the residual power ratio is 4 sin²(φ/2).
- **Complex scalar**, **LS FIR** and **Reference RX** fit a causal complex FIR on the first training interval. Row t of X contains x[t], x[t−1], …, x[t−L+1] with zero prehistory. The fit solves (XᴴX + δI)w = Xᴴd by complex Cholesky. The scalar case uses L = 1. Reference RX fits the separately observed signal. The fitted weights apply to the whole block, including the training interval. Short training can overfit, so the displayed in-sample BER is not a held-out guarantee.
- **LMS** and **NLMS** predict ŷ[t] = xₜᵀw, output e[t] = d[t] − ŷ[t], then update w by adding μ conj(xₜ)e[t] divided by a denominator. LMS uses L Pₓ + δ. NLMS uses ‖xₜ‖² + δ. Pₓ is the full-record average reference power, including gaps. The rate is dimensionless. High rates with correlated or bursty inputs can destabilize LMS.
- **RLS** minimizes exponentially weighted squared prediction error. Observation t contributes weight λ^(n−t) at n. A square-root implementation updates an upper triangular factor with complex Givens rotations, starting from √δI, then solves by back-substitution. Prediction precedes each update. The factor's diagonal has a numerical floor of 10⁻⁶√δ. RLS costs O(NL²) and supports 32 taps. Other estimators support up to 128.
- In each fitted or adaptive rule δ = regularization × Pₓ. An absent reference bypasses the estimator. Adaptive weights start at zero on every finite capture. Disabling continued adaptation freezes them after training. Batch training, block power calibration and centered filters use buffered data, so this is an offline laboratory.
- **Bandpass** and **Bandstop** use complementary centered Blackman-windowed sinc filters translated to the specified center frequency. The effective odd length is 2 floor(L/2) + 1 with a minimum of 3. Group delay is removed by indexing. **Notch** uses a first-order complex IIR with a zero at the selected frequency, a pole at the same angle scaled by r = (1−t)/(1+t), and gain (1+r)/2. Here t = tan(π BW/(2Fs)). The width is the separation of the half-power points. The notch retains its causal transient. These filters need no reference. Their reconstructed trace is input minus output.

## Measurement definitions

Ground truth is reserved for scoring after decisions. Let P denote mean complex power.

| Quantity | Calculation |
| --- | --- |
| SNR, SIR, JSR, SINR | 10 log₁₀ of P(s)/P(n), P(s)/P(j), P(j)/P(s) and P(s)/(P(j)+P(n)) |
| BER | XOR count divided by the number of compared bits, before and after |
| EVM | 100 √(Σ|detected symbol − transmitted symbol|² / Σ|transmitted symbol|²), using measured coordinates before hard decisions |
| Reference correlation | Absolute normalized zero-lag complex inner product between reference and untreated received IQ |
| Channel error | 10 log₁₀(‖w effective − h[0]‖²/‖h[0]‖²), zero-padding unequal lengths |
| Processing | Worker elapsed time for generation, channels, receivers, estimation, decisions and scoring, excluding visualization |

Channel error compares the final FIR with the initial impulse snapshot for one correctly synchronized, directly supplied waveform. It includes static reference gain and phase in the effective coefficients. It is unavailable with a separate reference channel, incorrect seed, start position, frequency, timing, sample clock or multiple active sources. A moving channel can therefore give high error against the initial snapshot even while adaptive tracking works. Plot weights are raw fitted coefficients.

### Rejection and desired-signal protection

At the cancellation point, let J equal j before conversion or the input-referred linear response to j after conversion. With quantization or compression, post-conversion J is instead the paired difference Fg(s+j+n) − Fg(s+n) with gain fixed. This choice measures a counterfactual change including the nonlinear interaction. **A nonlinear receiver does not admit a unique additive decomposition.**

Residual power is P(J − estimated interference). Any desired signal or noise subtracted in error also enters the residual. For desired input response u and its response v after cancellation, define

    G = min(1, |uᴴv|² / (uᴴu)²)
    depth = 10 log₁₀( G P(J) / P(J − estimated interference) )

For fixed reference subtraction the desired response is unchanged. For filters and adaptive or fitted estimators the map from observed d to output is linear at fixed reference and settings. A validation-only replay on the desired response isolates its transfer. It cannot alter receiver decisions. G penalizes attenuation and gives no credit for gain. Removing both the desired and interfering waveforms therefore fails the rejection test.

Desired response across a nonlinear receiver is measured by differencing otherwise identical records with and without the desired component at the same operating gain. Desired distortion is 10 log₁₀(P(output desired response − s)/P(s)). It includes receiver distortion and desired response removed by cancellation. In analog mode the depth is measured before hardware and the distortion after hardware.

Convergence uses up to 192 successive nonoverlapping windows, each at least 32 samples except a possible final remainder. The curve reports local residual, the depth formula using local powers and full-record G, and total error output power P(e). The convergence time is the endpoint of the first of three consecutive windows reaching 10 dB. For a static fit this indicates attainment of the threshold, not an online learning latency. No crossing gives an unavailable value. Perfect recovery can produce infinite depth. Zero power is −∞ dB. No input jammer, no complete symbols or a zero normalization denominator make the corresponding metric undefined.

A practical instrument with the same inputs can observe ADC voltages and overload, processing time, output error power, reference correlation and fitted coefficients. Exact granular noise requires the unquantized voltage. Separate component powers, reference-free true channel, true residual, desired distortion, BER, EVM against the transmitted data, depth and convergence require simulator truth or known test data.

## Validation checklist

Run `npm test -- src/tests/engine.test.ts` from the project root. The deterministic cases check the following tolerances.

| Check | Acceptance |
| --- | --- |
| Integer propagation with loss, phase and one echo | Signal-to-error ratio above 260 dB |
| Delay of 2.375 samples with 100 ppm clock error at 0.05 cycles/sample | Interior signal-to-error ratio above 50 dB |
| Coherent alignment with 13.5 samples of delay and carrier shift | Zero bit errors, EVM below 1%, truncated tail excluded |
| Same seeds, including fading | Identical IQ arrays and weights |
| Mid-rise ADC at 4, 8, 12, 14 and 16 bits | Exact code counts, complex granular power within 0.08 dB of Δ²/6 on a dense uniform ramp |
| Overload and cancellation order | Above 90% clipping digitally and zero clipping with idealized analog cancellation in the saturation preset |
| Known and oracle cancellation | Baseline signal-to-error ratio above 260 dB and 240 dB respectively |
| Static phase error | Agreement with analytic depth to nine decimal places in dB |
| Withheld references | Every practical reference-based method has zero estimate, zero depth and unchanged IQ |
| Gaussian training and three-path noiseless FIR | LMS, NLMS, RLS and batch LS each exceed 90 dB coefficient and held-out prediction signal-to-error ratios |
| Frequency selectivity | Two-tone separation above 65 dB in the FIR interior and steady-state notch output power below 10⁻¹⁸ |
| Desired suppression | A stopband spanning the full sampled spectrum yields negative depth |

The tests additionally cover threshold clipping by IQ pair, AGC and impairments, seed and sequence mismatch, missing echoes, partial reference, noisy reference, excluded emitters, frozen adaptation and the separate oracle boundary. See the project validation report for end-to-end results.

### Paired measurements

These measurements use seed 1042 and a 32,768-sample record at 1 MS/s. Each row compares 8,192 bits. The multipath trials reuse the identical received record and supplied waveform across algorithms, retaining a 16-tap FIR, 4,096 training samples, LMS/NLMS rate 0.04 and RLS forgetting factor 0.998 where applicable. The values illustrate one realization. For statistical comparisons, use repeated trials in [Experiments](experiments.md).

| Preset | Method | Stage | BER before | BER after | EVM after | Depth in dB | Clipped |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Buried Signal | Known | Post | 0.501953 | 0 | 11.25% | +∞ | 0% |
| Phase Mismatch, 5° | Known | Post | 0.501953 | 0.510498 | 254.77% | 21.19 | 0% |
| Multipath | Scalar | Post | 0.429443 | 0.284790 | 167.64% | 4.75 | 0% |
| Multipath | LS FIR | Post | 0.429443 | 0 | 14.02% | 38.24 | 0% |
| Multipath | LMS | Post | 0.429443 | 0.004395 | 36.06% | 20.87 | 0% |
| Multipath | NLMS | Post | 0.429443 | 0.003906 | 34.36% | 21.24 | 0% |
| Multipath | RLS | Post | 0.429443 | 0.000244 | 18.12% | 32.60 | 0% |
| ADC Saturation | Known | Pre | 0.504883 | 0 | 11.25% | +∞ | 0% |
| ADC Saturation | Known | Post | 0.504883 | 0.495117 | 787.75% | −7.94 | 100% |

A 5° phase mismatch at +30 dB JSR leaves the residual roughly 8.8 dB above the desired power. A positive cancellation depth alone does not guarantee communication recovery. In the saturation example, subtracting an unclipped reference after the converter overcorrects the clipped waveform. The negative rejection score records the increase in residual error.
