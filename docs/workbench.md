# Interference Lab

In the Interference Lab, powers use squared complex magnitude relative to unity. SNR refers to complex samples. PSD is two-sided, in dB relative to one unit² per Hz. A reported zero BER means no observed errors in the scored record. Infinite depth means an exactly zero residual under this model. Undefined results use an em dash.

## Reproduce a measurement

1. Choose **Labs → Interference Lab** and start with **Multipath**. The opening record has 32,768 IQ samples at 1 MS/s, 8,192 QPSK bits and two interfering echoes. The receiver assumes ideal clock and direct-path synchronization.
2. Compare **Scalar**, **LS FIR** and **NLMS** under Cancellation without advancing the seed. The same transmitter, reference, noise and channel feed each method. The first bits of a learning filter may be wrong even when its later decisions are accurate. Page through the payload to inspect that transition.
3. Open **Reference** using the slider icon. Try a 0.25-sample timing error or change the supplied sequence seed. The table compares the main and reference direct paths. The footer opens all measurements.
4. Select **ADC Saturation**. Switch the stage from post-ADC to ideal pre-ADC. Use a panel title to select **ADC histogram**. The nonlinear measurement warning also opens the metric definitions and values.
5. For statistical comparisons, open **Experiments**. Verify the independent variable, seeds and algorithms. Run the sweep, pin a cursor and export the trial table or plot. A single trial compares methods on exactly paired data. See [experiment behavior](experiments.md) for the seed schedule and intervals.

## Instrument controls

- **Play, step and reset** operate on complete independent bursts. Play requests up to four captures per second at 1×, with additional processing time. The master seed advances once per step. The separately configured source seeds stay fixed in the workspace. Reset restores the starting seed and clears capture history. Editing an input recomputes the current capture. Commit numerical edits with Enter or by leaving the field.
- **Presets** replace the model. A star indicates edited settings. Load the same preset again to discard edits. The master seed controls payload and noise. Advanced controls expose source seeds, timing and gating. Absolute source power and JSR are linked. Changing desired power preserves configured JSR.
- **Configuration** uses collapsible sections. Slider icons open full settings. Set additive channel terms to zero to bypass them, select None for fading, remove extra paths individually or load Ideal. Select the path to edit the transmitter or a specific interferer. The AWGN switch controls common receiver noise. Zero receiver bandwidth and compression bypass those stages.
- **Plots** switch via their titles. Drag the dividers, maximize a panel or change Layout. Zoom with the wheel on the spectrum, waterfall, waveform and correlation views. Drag to pan, click to pin a cursor, Shift-click to place up to four spectrum markers and double-click to reset. The snowflake holds the waterfall. Trace colors and toggles appear in the spectrum legend. Visualization settings expose additional inputs, peak hold, persistence and waterfall levels.
- **History** holds up to 128 computed workspace records, including parameter edits. The footer always refers to the last workspace result. Sweep results have a separate status, cursor and export.
- **Save / Load** round-trips the current model as JSON. In Experiments, Save sweep and Load sweep include both the base model and sweep parameters. UI geometry, history and captured data are separate from model settings.
- **Export IQ** writes a selected stream as alternating I then Q in little-endian Float32. Save both matching SigMF files for sample data and metadata. The frequency origin is 0 Hz. The optional JSON records the model used to generate that particular capture.

## Related guides

[Experiment runner](experiments.md) · [Signal models](signals.md) · [Channel and receiver](engine.md) · [Plot math](analysis.md) · [Validation](../VALIDATION.md)
