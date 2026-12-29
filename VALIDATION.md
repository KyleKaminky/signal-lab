# Signal Lab validation report

The initial instrument was validated on 22 December 2026 with Node 26.6.0, TypeScript 5.9.3, Vitest 4.1.10 and Chrome on macOS. All observations are synthetic. These tests establish properties of the discrete-time model. They do not estimate performance on any physical radio.

## Reproduction

From the project directory, install dependencies with `npm ci`. Run the following commands.

```sh
npm test
npm run build
VITE_SWEEP_REPORT=1 npm test -- src/tests/paired-benchmarks.test.ts --reporter=verbose
```

For production UI verification, start `npm run preview -- --host 127.0.0.1 --port 4173`. In a second terminal run `URL=http://127.0.0.1:4173/ npm run test:browser` and `URL=http://127.0.0.1:4173/ npm run test:learning`. Each test uses a separate headless browser and writes a temporary directory of screenshots and downloads. There is no need to attach an SDR, grant device access or import external IQ.

**Results** · All 205 tests passed across twelve files, including the 113 instrument tests. TypeScript and the Vite production build passed. The build emits independent capture, sweep and teaching workers.

| Suite | Passed | Main checks |
| --- | ---: | --- |
| [Signals](src/tests/signals.test.ts) | 46 | Bit and analog round trips, noise theory, interference calibration, deterministic timing and educational sequences |
| [Engine](src/tests/engine.test.ts) | 31 | Propagation, synchronization, ADC, oracle isolation, mismatch, adaptive convergence, desired-signal leakage |
| [Analysis](src/tests/analysis.test.ts) | 20 | FFT scaling, PSD averaging, waterfall, cross-correlation and histogram |
| [Sweeps](src/tests/experiments.test.ts) | 9 | Seed pairing, all axes, stage order, interval calculation, file reproducibility and chart behavior |
| [Model import](src/tests/config.test.ts) | 5 | Round trip, malformed inputs, numerical bounds and incompatible configurations |
| [Paired benchmark](src/tests/paired-benchmarks.test.ts) | 1 | 190 simulations, analytic phase residuals and comparison across algorithms and ADCs |
| [Sweep worker](src/tests/sweep-worker.test.ts) | 1 | Pause and resume without skipped or repeated trial coordinates |
| [Radio lessons](src/tests/radio-learning.test.ts) | 21 | Trace timing, phase, power, aliasing, tapering, leakage and eight challenges |
| [IQ lessons](src/tests/iq-learning.test.ts) | 20 | Mixing, signed frequency, decisions, BER, EVM, pulse shaping and ten challenges |
| [Cancellation lessons](src/tests/cancel-learning.test.ts) | 17 | Reference error, echoes, tracking, conversion and ten challenges |
| [Course integration](src/tests/course.test.ts) | 31 | Routing, equation rendering, example settings, lab configuration and FFT readings |
| [Responsiveness](src/tests/responsiveness.test.ts) | 3 | Continuous slider input, stale responses, zero-copy access to non-enumerable capture data |

## Teaching checks

The production site was exercised in Chrome at 1440 × 960 and 390 × 850. The learning suite visited every lesson, checked canvas containment and drawing and checked for horizontal overflow. It rejected all 28 starting challenge states, then entered each worked solution through the visible controls and checked for success. It also exercised quiz feedback, progress across reload, theme selection, search, sample animation, trace visibility, expansion, preset switching, chart CSV and both lesson return routes. The saved interference setup preserved a 5° reference error at +30 dB JSR.

One controlled check starts at 800 Hz and 1.5 V peak over 5 ms. The measured swing is 3 V. At 600 Hz and 0.8 V the scope shows three cycles and 1.6 V peak to peak. The second-tone FFT check moves a 0.5 V component from 2,500 Hz to 2,000 Hz, and reports zero at the original bin when the tone is disabled. [Course model assumptions](docs/learning.md) distinguish real voltage, complex samples, symbol SNR and receiver sample SNR.

These checks establish reproducibility, arithmetic consistency and reachability of the worked examples. A pilot with beginning students remains outstanding. Small-screen checks use a resized Chrome viewport. The original engineering instrument remains desktop-first.

## Numerical evidence

**Detection** · All ten digital modulation schemes recovered the original data without bit errors in their noise-free tests. The three analog demodulators recovered the test waveform within 10⁻⁹ absolute error. For GFSK the discriminator soft values include intentional pulse memory. Hard decisions are scored separately.

**Noise** · With coherent rectangular pulses at four samples per symbol, BER was within 2.63 binomial standard errors of theory at 0, 3 and 6 dB Eb/N0, inside the fixed 5σ tolerance. At 3 dB the theoretical BER is 0.0228784. BPSK produced 1,600 errors in 65,536 bits and Gray QPSK produced 3,021 errors in 131,072 bits. [Equations and complete measurements](docs/signals.md#numerical-validation).

**Power and FFT** · The 13 source types met the full-record +25.5 dB JSR target within 10⁻⁹ dB under unity propagation. The integrated spectral density matched window-weighted time-domain power within 10⁻¹¹. A direct DFT independently checked Fourier orientation and scaling. Signed lag extrema and non-power-of-two record correlations agreed within 10⁻⁷. [Spectral tests and tolerances](docs/analysis.md#validation).

**Receiver** · The integer phase and delay fixture exceeded 260 dB signal-to-error ratio. A 2.375-sample delay with clock error exceeded 50 dB on the interior test tone. After aligning a 13.5-sample path with carrier shift, the receiver produced no bit errors and less than 1% EVM. In-range converter noise on a uniform ramp was within 0.08 dB of Δ²/6 across the tested bit depths. Clipping counts either component exceeding full scale.

**Cancellation integrity** · Practical algorithms receive the observed input, explicit synthesized reference, sample rate and canceller settings. Only the separate oracle branch receives actual interference. Withholding the reference left all reference estimators with a zero estimate. An incorrect Gaussian seed yielded essentially zero mean depth for scalar fitting. Oracle subtraction restored the linear baseline above 240 dB signal-to-error ratio. A full-band stop filter was penalized for erasing the desired waveform. LMS, NLMS, RLS and LS FIR each exceeded 90 dB coefficient and held-out prediction signal-to-error ratios on the noiseless, three-path convergence fixture. [Engine assumptions, tests and paired captures](docs/engine.md).

## Paired five-seed results

Each row uses seeds 1042–1046, 32,768 samples at 1 MS/s and the same capture for competing methods within each trial. BER is the mean of per-trial fractions over 8,192 QPSK bits per trial. All rows below use QPSK.

| Setting | Method | Mean BER | Mean depth |
| --- | --- | ---: | ---: |
| Buried, +30 dB JSR | None | 0.499268 | 0 dB |
| Buried, +30 dB JSR | Known | 0 | +∞ |
| Phase error 5°, +30 dB JSR | Known | 0.499805 | 21.19 dB |
| Two echoes, first −4 dB | Complex scalar | 0.292285 | 4.76 dB |
| Same echoes | LS FIR | 0 | 39.95 dB |
| Same echoes | NLMS | 0.004541 | 21.39 dB |
| Saturation, +24 dB JSR | Known, ideal pre-ADC | 0 | +∞ |
| Same 8-bit ADC | Known, post-ADC | 0.498950 | −7.96 dB |

Perfect sample matching can remove the modeled interference in floating point. A 5° phase error leaves a residual with power ratio 4 sin²(2.5°), approximately 8.8 dB above the desired signal in this test. Digital subtraction after clipping can increase the residual. In that case paired fixed-gain differences quantify incremental changes, and a unique additive signal decomposition is impossible. [Additional measured points and confidence interval conventions](docs/experiments.md).

## Browser verification

Chrome rendered the five default panels and seven additional views. Inspection covered 1024 × 700, 1280 × 760, 1440 × 920 and 1600 × 1000 desktop viewports, plus a 390 × 844 narrow layout. The browser run exercised capture scheduling, seed reset, zoom and cursor inspection, maximize and resize, multiple sources, path editing, fractional timing, phase mismatch, pre- and post-ADC subtraction, JSON loading, OFDM, FM, grayscale recovery and the six-panel grid.

The default Multipath sweep completed 165 runs, comprising 11 echo gains × 5 trials × 3 methods. The test paused and resumed a run, then cancelled another. It checked the CSV row count, PNG signature, IQ file size and SigMF datatype. The sample file for a full 32,768-pair record is 262,144 bytes. The extended check exercised waterfall hold, a frequency marker, stage selection, saved sweep reload, cursor pinning and the exported capture’s mean power. An independent Node replay of the exported configuration reproduced all 65,536 Float32 components exactly, with mean complex power 0.1350270267. Browser checks complement the numerical tests. They do not establish cross-browser equivalence.

### Saved results

- [Workspace capture](docs/results/workspace.png) and [completed sweep](docs/results/experiments.png)
- [Loadable sweep setup](docs/results/signal-lab-sweep.json) and [all 165 trial rows](docs/results/signal-lab-trials.csv)
- [Exported BER plot](docs/results/signal-lab-ber.png)

## Known limitations and interpretation

- Captures are finite bursts of 1,024 to 262,144 IQ pairs. Play advances independent bursts. Filter state, oscillator walks and channel evolution start again for each burst. The waterfall covers one burst. The eye diagram overlays input-referred I before matched filtering and uses the final persistence interval. DSSS uses chip periods.
- The clock, nominal transmit gain, carrier and desired direct path are supplied. There is no acquisition loop, blind estimation, FEC, adaptive desired-path equalizer or packet framing. Time-varying fading and echoes remain in the measured decisions. Measurement excludes incomplete terminal symbols.
- Analog payloads are simulated tones. Digital audio is 8-bit PCM, text is seven-bit ASCII in bytes and the grayscale target is 16 × 16. Analog payload traces show a common contiguous tail interval with independent vertical scales. Analog BER and symbol EVM are undefined.
- The simulator uses complex baseband with an explicit finite sample rate. Frequencies outside its Nyquist interval wrap. Avoid offsets and composite bandwidths that alias unless aliasing is the subject of the test. RRC pulses and fractional-delay kernels are finite approximations.
- The second reference receiver models an independent propagation path and additive noise with ideal floating-point capture. It has no second nonlinear ADC. Multiple supplied sources form one reference. They share one estimated FIR even when their actual paths differ. The impulse display uses the first enabled path at capture start. Estimated taps represent the fitted reference-to-observation mapping.
- Batch LS uses its training interval for fitting and scoring. Adaptive filters include startup transients. Disable continued adaptation to freeze coefficients after training. Filter limits are 128 taps, or 32 for square-root RLS. Large records with long filters or numerous paths can run slower than the chosen playback rate.
- Ideal analog cancellation acts upstream of the entire receiver. AGC uses a block RMS setting. The free-space control assumes unity antenna gains. The generic 8-bit SDR is a model without device-specific calibration.
- Cancellation depth includes a coherent desired-signal retention penalty. Always inspect BER, EVM, distortion and overload together. Infinite depth means the simulated residual is exactly zero. Zero observed BER gives no guarantee for unobserved bits. Pointwise trial intervals omit cases with insufficient variation. A short run with zero errors can still have substantial uncertainty.

## Suggested research

1. Hold out a separate evaluation burst after fitting the FIR. Sweep training duration against channel coherence time and compare steady-state BER to whole-burst BER.
2. Introduce pilot-based timing and carrier estimation. Quantify the penalty relative to the known direct path used here.
3. Fit separate filters for several supplied references. Study how source correlation affects conditioning, desired-signal leakage and required training time.
4. Add a reference ADC with independent clipping and clock drift. Compare joint reference quality and main receiver dynamic range at equal total converter resolution.
5. Use paired bootstrap intervals for method differences and explicit rare-event bounds for low BER. Increase the trial count until the precision supports the intended conclusion.
