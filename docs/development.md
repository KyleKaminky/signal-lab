# Development

Follow the [quick start](../README.md#quick-start) to install the project. The application uses React, TypeScript, Vite, FFT.js, Canvas 2D and Web Workers. The development and validation environment used Node 26.6 and npm 11.

## Verify a change

```sh
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

The build type-checks the source and writes `dist/`. Serve that directory over HTTP so the browser can load modules and workers. With the preview running, open a second terminal in the repository and run both suites.

```sh
URL=http://127.0.0.1:4173/ npm run test:learning
URL=http://127.0.0.1:4173/ npm run test:browser
```

The scripts use a new headless Chrome profile. To use Playwright Chromium, run `npx playwright install chromium` once and set `CHANNEL=chromium` for the tests. With no URL override, both scripts target the development server on port 5173. Output goes to a fresh temporary directory. Check [validation](../VALIDATION.md) for the assumptions and numerical tolerances.

## Check slider and pointer responsiveness

Run `node scripts/check-responsiveness.mjs` with the development server up. Repeat against the production preview with `URL=http://127.0.0.1:4173/ node scripts/check-responsiveness.mjs`. The test drives the Phase error and JSR sliders and compares pointer movement on a paused spectrum with movement during a capture. It counts distinct measurement updates and reports the largest interval between animation callbacks. These are browser measurements, separate from the DSP timer in the footer. Compare runs on the same machine, at the same pixel ratio. Timing figures depend on system load.

The worker accepts one active job and keeps the newest pending settings. A completed preview can update plots during a drag. Only the settled result enters capture history or scores a challenge. Keep large buffers behind the getters on `CaptureView` so development profiling does not enumerate each IQ sample.

## Update documentation images

The browser scripts print their output directories. The learning suite produces `opening.png`, `IQ.png` and `lesson-22.png`. Review the traces, then copy the images to `docs/images/` as `reading-a-wave.png`, `rotating-arrow.png` and `phase-error.png`. The instrument suite produces `initial.png` and `complete.png` for `docs/results/workspace.png` and `docs/results/experiments.png`. Keep the trial data and sweep setup paired.

## Code map

| Module | Responsibility |
| --- | --- |
| `src/model.ts` | Typed configuration and data contracts |
| `src/dsp/math.ts`, `signals.ts`, `signals/` | Seeded sequences, FFT.js, modulation, matched detection and interference |
| `src/dsp/kernels.ts`, `channel.ts`, `receiver.ts` | Delay interpolation, filtering, independent paths, ADC |
| `src/dsp/reference.ts`, `cancellation.ts`, `regression.ts` | Synthetic references, practical estimators and solvers |
| `src/dsp/metrics.ts`, `analysis.ts` | Validation scores, periodograms, correlation and histogram |
| `src/simulation/` | Capture engine, presets, input validation and workspace worker |
| `src/experiments/` | Sweep planner, worker, statistics, plots and export |
| `src/learn/`, `src/main.tsx` | Lessons, lab models, teaching worker, navigation, progress and Canvas charts |
| `src/components/`, `src/Instrument.tsx` | Canvas rendering, controls, workspace and application state |
| `src/tests/`, `scripts/check-browser.mjs`, `scripts/check-learning.mjs` | Numerical and browser regression checks |

The capture and sweep workers have separate lifetimes and run the same deterministic engine. A third worker computes lesson plots and introductory lab measurements. Float64 interleaved arrays stay in the DSP pipeline, and the workspace worker transfers their buffers to the UI. Plotting uses Canvas 2D. The practical cancellation entry point accepts only observed IQ, supplied reference, sample rate and algorithm parameters. Keep this boundary when adding estimators. Oracle subtraction lives in the engine. Add a regression for missing or unrelated references and a paired test against a known baseline.
