# Experiments

The Experiments tab runs a dedicated module worker. It takes a snapshot of the lab configuration when **Run sweep** is pressed and calls the same `simulate` function used by the live instrument. Changing the lab during a run leaves the current measurement intact. A notice identifies results acquired with a different setup.

## Running and comparing

1. Choose a lab preset and adjust the receiver, source channels and supplied references in the lab.
2. Choose the independent variable and output metric in Experiments. Use equal minimum and maximum values to compare algorithms at a single operating point. With several enabled sources, choose the one to vary.
3. Set the number of trials per point and a starting seed, or expand **Explicit seeds** and enter one distinct unsigned 32-bit integer per trial. Check the cancellers to compare. **Compare pre- and post-ADC** evaluates both placements for every method.
4. Run, pause, resume or cancel. Pause takes effect between worker batches, after the current realization finishes. Cancellation terminates the worker immediately and keeps completed batches. A new run replaces the current results.
5. Click a legend entry to hide or show a trace. The cursor table includes all algorithms. Hover to inspect a point, click to pin it, use the arrow keys to move and Escape to release. Switch metrics at any time without repeating the simulation.

| Question | Setup | Independent variable | Output |
| --- | --- | --- | --- |
| What happens near the noise floor? | Clean QPSK | SNR | BER after |
| Does an accurate reference cancel a buried signal? | Buried Signal, None and Known | JSR | BER after |
| What happens if the reference rotates or slips? | Phase Mismatch, Known and Scalar | Reference phase error or timing error | Cancellation depth |
| Can the canceller match multiple paths? | Multipath, Scalar, LS FIR and NLMS | Multipath echo gain | BER after |
| How many taps model the channel? | Multipath, LS FIR | FIR length | Channel estimation error |
| Does digital subtraction undo clipping? | ADC Saturation, Known, both placements | JSR or ADC resolution | BER after, ADC clipped |
| Do different noise realizations cancel? | Random Noise, Scalar and Known | Reference seed error | Cancellation depth |
| What does a separate receiver add? | Noisy Reference, Reference RX | Reference SNR | Cancellation depth |
| How fast can an estimator track motion? | Moving Channel, NLMS | Adaptation rate | Convergence time |
| How does occupied bandwidth affect recovery? | Co-Channel Communications, None and Scalar | Interference bandwidth | BER after |
| What is lost to quantization? | Hardware Limitations, Known | ADC model | EVM after |

### Axis conventions

The numeric sweep evaluates `min + i × step` in ascending order and includes the maximum only if it lies on the grid. A tolerance of 10⁻⁹ in the point count avoids missing a floating-point endpoint. Coordinate values round to 13 significant digits. The ADC model axis is categorical. Its labels are Float, 8-bit, 12-bit and 16-bit, with 0 in the CSV denoting the floating-point bypass.

JSR controls the selected transmitter's active power relative to the desired transmitter, before path effects. The SNR sweep sets the additive noise variance from nominal transmit power, per complex sample. Measured receiver-input JSR and SNR are separate output metrics. Multipath echo gain edits the first extra path on the selected interference channel, adding a three-sample echo if none exists. Interference bandwidth uses band-limited Gaussian noise in place of the selected source for the sweep, with the remaining source settings retained. Receiver gain disables AGC. Constant traces can be expected when an algorithm ignores the selected variable.

The pre-ADC model is idealized cancellation before the receiver chain. Post-ADC subtraction cannot undo overload. For nonlinear stages, residual and distortion metrics use paired simulations with the corresponding gain fixed. Contributions need not add linearly. Consult [the engine notes](engine.md) for exact definitions.

## Reproducibility and statistics

A sweep pairs the same trial across all points, algorithms and stages. Trial seeds increment from the starting value modulo 2³² unless explicitly supplied. To vary every source across trials, source seed \(u\) becomes

\[
u_t = [u + 2654435769(s_t - s_{lab})] \bmod 2^{32}.
\]

The odd stride permutes the 32-bit space and prevents adjacent trial seeds from simply reusing a neighboring source's stream. Selecting the original lab seed preserves all original source seeds. Repeated deterministic patterns are still deterministic. Changing a seed need not affect a tone or a user-entered message. Each method regenerates the same composite from these parameters. Reference RX can use its own observation path, and only Oracle receives the exact propagated interference contribution.

For each point and trace, the chart uses the arithmetic mean of per-trial metrics in their displayed units, including values in dB. BER is the mean of per-trial BER values. Trials are equally weighted. Missing metrics such as undefined channel error or failure to converge are excluded. The cursor shows **valid / completed** so that conditional convergence times can be distinguished from universal convergence. Exact signed infinities remain infinite and have their own labeled row. Mixed opposite infinities give an undefined mean. A missing statistic appears as a dash.

For \(n \ge 2\) defined observations with finite nonzero sample standard deviation \(s\), vertical whiskers show a pointwise 95% interval

\[
\bar y \pm t_{0.975,n-1}\,s/\sqrt n .
\]

The implementation uses Student critical values rounded to three decimal places up to 30 degrees of freedom, then the normal quantile expansion through the inverse-square term. BER and correlation limits are intersected with [0, 1]. These are approximate intervals for independent trial means. They can be unreliable for a few trials or highly skewed distributions. They do not account for multiple comparisons, and paired differences require their own analysis. Constant observations and singleton trials omit whiskers. In particular, zero observed bit errors do not establish zero underlying error probability. Log BER shows observed zeros on a separate row without assigning a fabricated positive floor.

## Export and limits

- **Save sweep** writes JSON with the lab configuration and pending sweep settings. **Load sweep** validates and restores both. Save the setup before editing it to preserve the current run for replay.
- **CSV** writes every completed trial, trial and source seeds, stage, algorithm, all scientific metrics, and the selected output's current group summary. Processing time is omitted because it depends on runtime load. Empty cells denote missing observations. Infinite dB values use `Infinity` or `-Infinity`.
- **PNG** exports the visible traces, legend and chart at twice the plotting resolution. Use the saved JSON and CSV together for a complete record.
- A run is bounded to 501 coordinates, 1,000 trials per coordinate and 50,000 total realizations. Cost scales with sample count, number of sources and filter length. Use fewer samples when testing long adaptive filters. A cancelled run cannot resume. Paused runs can.

## Measured comparisons

These are selected means from 190 full simulations of the unmodified preset models. Each coordinate and method used the same five seeds, 1042–1046, at 1 MSa/s and 32,768 complex samples per trial. Reproduce the measurements from the project root.

```sh
VITE_SWEEP_REPORT=1 npm test -- src/tests/paired-benchmarks.test.ts --reporter=verbose
```

| Preset and setting | Method | BER after | EVM (%) | Depth (dB) |
| --- | --- | ---: | ---: | ---: |
| Buried Signal, +30 dB JSR | None | 0.499268 | 2914.11 | 0 |
| Buried Signal, +30 dB JSR | Known | 0 | 11.21 | +∞ |
| Buried Signal, +30 dB JSR | NLMS | 0.033350 | 127.67 | 21.84 |
| Phase Mismatch, 0.1° | Known | 0 | 12.32 | 55.16 |
| Phase Mismatch, 1° | Known | 0.0000244 | 52.11 | 35.16 |
| Phase Mismatch, 5° | Known | 0.499805 | 254.50 | 21.19 |
| Multipath, −4 dB first echo | Scalar | 0.292285 | 173.82 | 4.76 |
| Multipath, −4 dB first echo | LS FIR | 0 | 13.22 | 39.95 |
| Multipath, −4 dB first echo | NLMS | 0.004541 | 35.45 | 21.39 |
| ADC Saturation, +24 dB JSR | Known, pre-ADC | 0 | 11.21 | +∞ |
| ADC Saturation, +24 dB JSR | Known, post-ADC | 0.498950 | 785.44 | −7.96 |
| Random Noise, matching seed | Scalar | 0 | 11.22 | 50.37 |
| Random Noise, seed offset by 1 | Scalar | 0.239404 | 198.24 | −0.00043 |
| Hardware Limitations, float | Known | 0 | 11.21 | +∞ |
| Hardware Limitations, 8-bit | Known | 0 | 16.07 | 38.20 |
| Hardware Limitations, 12-bit | Known | 0 | 11.23 | 59.86 |
| Hardware Limitations, 16-bit | Known | 0 | 11.21 | 88.08 |

The phase-only residual has amplitude ratio \(2|\sin(\Delta\phi/2)|\). The benchmark checks measured depth against the corresponding dB prediction to eight decimal places. All other comparisons test relative performance on the specified record lengths and seeds. In the saturation case, the ADC clipped 100% of samples with post-ADC cancellation and 0% with ideal pre-ADC cancellation. A negative depth means that subtraction increased the measured residual. The 8-bit model with AGC in Hardware Limitations shows a different effect. BER stayed at zero on the observed records while quantization raised EVM.
