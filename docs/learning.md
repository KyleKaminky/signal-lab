# Learning in Signal Lab

A fresh browser opens **Reading a radio wave**. Follow the three paths in order or use the sidebar and search to jump to a specific topic. Lessons run locally, including the interactive exercises. Only the optional reading links leave the site. The Python snippets are examples to copy into your own interpreter.

## Use a lesson

- Predict the result, change a control and compare the plotted trace with the readings. Type a number and press Enter or move focus away to commit it. The small play button sweeps a setting or advances the sample cursor. Reset restores that lesson’s original values.
- Move the pointer over a chart to inspect the nearest plotted point. Select a legend entry to hide or reveal it. Expand a chart to inspect detail and press Escape to restore it.
- Quick check gives a different explanation for each answer. Start challenge restores the initial setup. Check settings scores the current state against the lesson target. A missed attempt makes a worked solution available. You can repeat the exercise.
- Answer both checks correctly in one visit or select Mark complete. Select Lesson complete to undo it. The browser stores completed lesson identifiers, your last lesson and the reading theme locally. Progress belongs to the current browser profile and site origin. It does not sync.
- Use **Open lab** at the foot of a demo to pass its current settings to the corresponding instrument. The return link restores the settings that launched the lab. Later edits in the full lab stay separate. In the four introductory labs, Copy setup link captures the current controls, including any seed. The Interference Lab uses its existing JSON Save and Load commands. Save before navigating away.

## Measurement conventions

**Signal Playground** computes voltage A as a sine with adjustable peak, frequency and starting phase. B uses A’s frequency plus an offset and adds a phase shift. Both voltage traces use 256 samples per millisecond. The sum across a resistance R gives instantaneous power (A + B)²/R. Mean power uses trapezoidal integration over the displayed time span. A short span can cover a fraction of a cycle. The reported mean then depends on the endpoints. The dBm reference is 1 mW.

**Fourier Lab** samples a pair of real cosines. A one-sided amplitude spectrum divides the FFT magnitude by the sum of the window weights, doubling the interior bins. DC and the Nyquist bin are unpaired. A bin-centered isolated cosine recovers its peak voltage when the window does not mix nearby components into that bin. The closest bin to B measures the entire record at that frequency, including any other energy there. Native spacing is the sample rate divided by the sample count. Zero padding changes plotted spacing while keeping the captured time fixed. The relative logarithmic display uses the measured peak and stops at −120 dB. A silent recording has no peak to use as a reference.

**IQ Lab** generates a complex exponential sampled at 128 Hz. The mixer multiplies it by the conjugate of the tuning reference. The output rotates at input frequency minus tuning frequency. The FFT uses 128 distinct samples. The time display includes one repeated endpoint for comparing the start and end of a turn. The magnitude spectrum shows signed bins from −18 to +18 Hz, covering all selectable frequency differences. I alone discards the imaginary component before its FFT.

**Modulation Lab** uses the project transmitter and detector for 1,024 symbols at 1,000 symbols per second. Gain and timing are known. Any chosen phase error remains at the detector. With mean signal power normalized to one, symbol energy in discrete time equals the samples per symbol. Complex noise variance is this energy divided by the linear symbol SNR. The diagram shows received samples against ideal symbol positions. The highlighted decision is selected from the first 16 symbols. Bit counts and RMS error vector magnitude cover the record. The pulse spectrum uses the transmitted samples.

**Interference Lab** uses the same capture engine as the full instrument. The teaching setup fixes the QPSK burst at 32,768 samples, 1 MS/s and 8,192 bits. The supplied reference and its errors are explicit. Receiver timing and desired carrier phase are known. The simulator can isolate the true interference to score a subtraction. The receiver sees the mixture and supplied reference. See [the estimator and scoring specification](engine.md) for distortion, clipping, training and pre-ADC assumptions.

## Extending the course

A [lesson](../src/learn/types.ts) declares the lab, initial settings, visible controls, plotted outputs, feedback and challenge. Pure numerical functions return typed series and readouts in [the teaching worker](../src/learn/lab.worker.ts). Share numerical logic with the instrument when the models agree. Keep each fixed-seed example reproducible. Add a regression for any new control or numerical claim. [The teaching guide](TEACHING.md) includes a writing brief, review prompt and annotated references.
