# Signal Lab

**Can you recover a message when the interference is 1,000 times stronger?**

Signal Lab is a browser-based radio lab with **28 interactive lessons and five simulators**. Start by measuring a wave, then build up to recovering bits from overlapping signals. All samples are synthetic and generated locally. Once installed, it runs offline without radio hardware or a backend.

[Quick start](#quick-start) · [Learning paths](#learning-paths) · [Try an experiment](#five-degrees-off) · [Validation](VALIDATION.md) · [Documentation](#documentation)

![Signal Lab running the Multipath preset. The received constellation is spread out, while the recovered symbols form four distinct clusters.](docs/results/workspace.png)

*Interference Lab, Multipath preset. The blue points show what the receiver sees. The cyan points show the same capture after adaptive cancellation.*

## Quick start

Install Node.js 22.12 or later with npm. To clone the private repository, sign in to the [GitHub CLI](https://cli.github.com/) with an account that has access.

```sh
gh repo clone KyleKaminky/signal-lab
cd signal-lab
npm ci
npm run dev
```

Open the local URL Vite prints. On your first visit, **Reading a radio wave** opens with four cycles in five milliseconds. Try doubling **Frequency** and watch which parts of the trace change.

Already comfortable with signals? Choose **Labs → Interference Lab** to go straight to the workbench.

## Learning paths

| Path | Lessons | What you’ll measure | Labs |
| --- | ---: | --- | --- |
| Radio signals | 8 | Period, voltage, power, aliasing and spectral leakage | Signal Playground · Fourier Lab |
| IQ and digital modulation | 10 | Rotation, frequency shifts, symbol decisions and bit errors | IQ Lab · Modulation Lab |
| Interference and cancellation | 10 | Reference errors, echoes, convergence and clipping | Interference Lab |

| Measure a wave | Follow an IQ sample |
| :---: | :---: |
| [![First lesson with an 800 Hz waveform and frequency and amplitude controls](docs/images/reading-a-wave.png)](docs/images/reading-a-wave.png) | [![A rotating arrow on the IQ plane beside the two component waveforms](docs/images/rotating-arrow.png)](docs/images/rotating-arrow.png) |

Each lesson pairs a prediction with a live plot. Change the controls, check your answer, then try a new target. Hints and worked solutions are available if you get stuck. **Open lab** carries the current settings into the full instrument.

Use **⌘K** or **Ctrl+K** to search. Progress stays in your browser.

## Five degrees off

A perfect copy of an interfering signal can cancel it in a linear receiver. How close does the copy have to be?

1. Search for **Five degrees off**. Leave **Power gap** at **+30 dB**. That’s 1,000 times the power of the message.
2. Set **Phase error** to **0°**. Check **Wrong bits** and the four clusters in the constellation.
3. Try **5°**. The receiver removes about **99.24%** of the interference power. The remaining **0.76%** still has **7.6 times** the power of the message.
4. Predict what happens at **2.5°**, then compare **Depth** and **Residual gap**.

[![A five-degree phase error leaves the reference arrow slightly misaligned and scatters the recovered symbols.](docs/images/phase-error.png)](docs/images/phase-error.png)

### What the simulations measured

These results use five paired seeds, 8,192 message bits per capture and the same +30 dB power gap. Each trial uses the same received samples for the methods being compared.

| Receiver setting | Mean bit error rate | Mean cancellation depth |
| --- | ---: | ---: |
| No cancellation | 49.93% | 0 dB |
| Exact waveform subtraction | 0 observed errors | ∞ in the ideal model |
| Subtraction with 1° phase error | 0.00244% | 35.16 dB |
| Subtraction with 5° phase error | 49.98% | 21.19 dB |

The receiver assumes known timing and desired carrier phase. An exact match leaves a zero residual in this floating-point example. Zero observed errors in a finite run cannot guarantee error-free reception. See the [benchmark and tolerances](VALIDATION.md#paired-five-seed-results) and [phase sweep results](docs/experiments.md).

## Run your own comparison

Select **Labs → Interference Lab → Multipath**. Keep the seed fixed and compare a scalar fit, a least-squares filter and an adaptive filter. Inspect the recovered payload alongside the spectrum, waterfall and constellation.

Open **Experiments** to vary one parameter across repeated trials. Save settings as JSON, export measurements as CSV or PNG, or export simulated IQ as interleaved complex Float32 with SigMF metadata.

<details>
<summary><strong>Inspect a completed 165-run multipath sweep</strong></summary>

The example compares three methods at eleven echo gains with five trials per point. In **Experiments**, use **Load sweep** to open the saved setup, then select **Run sweep**.

![Bit error rate versus echo gain for Scalar, LS FIR and NLMS with five paired trials per point](docs/results/experiments.png)

[Setup JSON](docs/results/signal-lab-sweep.json) · [Trial data](docs/results/signal-lab-trials.csv) · [Exported plot](docs/results/signal-lab-ber.png)

</details>

## Documentation

| If you want to… | Start here |
| --- | --- |
| Follow the lessons or check units | [Learning guide](docs/learning.md) |
| Use the receiver, plots and presets | [Workbench controls](docs/workbench.md) |
| Understand the signal processing | [Waveforms](docs/signals.md) · [Channel and cancellation](docs/engine.md) · [Spectral analysis](docs/analysis.md) |
| Reproduce or evaluate a result | [Experiments](docs/experiments.md) · [Validation report](VALIDATION.md) |
| Work on the project | [Build, tests and code map](docs/development.md) · [Writing a lesson](docs/TEACHING.md) |

Built with React, TypeScript and Vite. Web Workers run the simulations, FFT.js computes transforms, and Canvas draws the measurements.
