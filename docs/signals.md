# Waveform models and modem validation

## Conventions and synchronization

One burst contains `n` complex samples. Each pair in the interleaved Float64 array stores I followed by Q. A positive offset rotates counterclockwise. Time starts at zero. The measured sample power is

$$P(x) = \frac{1}{N}\sum_{k=0}^{N-1}|x_k|^2.$$

A setting of 0 dB corresponds to unit power. Each nonzero synthesized burst is multiplied by

$$g=\sqrt{10^{P_\mathrm{set}/10}/P(x)}$$

before applying its carrier $\exp(j[2\pi f k/f_s+\phi])$. Positive $\phi$ is entered in degrees. An all-zero OOK payload stays silent. The receiver uses the calibrated gain, carrier phase, frequency and sampling clock. The engine compensates the configured direct propagation path and drops samples lost to delay. The modem sees only the aligned observed samples, modulation configuration and gain. Bit decisions do not use the transmitted bitstream or symbol sequence. Carrier acquisition, clock estimation and blind equalization remain outside this model.

Only whole data symbols or OFDM blocks are scored. A final incomplete interval is idle except for pulse tails. If the record cannot hold even one complete symbol, the partial first symbol can still be viewed and BER is undefined. Doppler, high carrier offsets and wideband sources can cause aliasing. This is a discrete-time complex baseband simulator. Keep occupied bands within $[-f_s/2, f_s/2)$ for an unaliased experiment.

## Payloads

- Random bits use the simulation seed and a stream separate from noise. A short payload repeats until the burst is filled. Choose a bit length at least as large as the burst for independent random data throughout.
- ASCII occupies the low seven bits of each 8-bit byte. Binary patterns discard characters other than 0 and 1. Bytes enter the serial stream most significant bit first.
- The resolution target is a 16 × 16 array of unsigned 8-bit pixels in row-major order. A complete target needs 2,048 bits.
- Digital tones are unsigned 8-bit PCM at 8 kHz. Analog sources use the simulation sample rate. Multitone averages cosines at 1, 1.5 and 2.25 times the tone frequency. Set the fundamental below the audio sample rate divided by 4.5 to avoid aliasing.

## Modulation and decision rules

| Mode | Transmit model | Decision statistic |
| --- | --- | --- |
| BPSK | 0 maps to −1, 1 to +1 | Nearest real point |
| QPSK, 16-QAM, 64-QAM | Independent Gray-labeled axes with mean symbol energy 1 | Nearest Euclidean point |
| 8-PSK | Gray labels in angular order, starting on the positive real axis | Nearest unit phasor |
| OOK | Real levels 0 and √2 | Threshold at 1/√2 |
| DSSS | BPSK scaled by successive chips of a known, repeated bipolar code | Matched chip samples multiplied by the known code and averaged per bit |
| OFDM | QPSK on every FFT bin, unitary IFFT, cyclic prefix copied from the tail | Discard prefix, unitary FFT, nearest QPSK point |
| BFSK | Continuous phase, instantaneous frequency ±deviation | Mean unwrapped differential phase per symbol divided by the nominal phase step |
| GFSK | BFSK with a Gaussian frequency pulse, BT = 0.5 | Same discriminator as BFSK |
| AM | Carrier plus index times real audio | In-phase detector, remove carrier and divide by index |
| FM | Increment phase by audio scaled by $2\pi\Delta f/f_s$ | Lag-one phase discriminator |
| SSB | Upper sideband using analytic sine and cosine pairs | Coherent real part |

For FSK and FM the detector uses the principal phase of $x_k x_{k-1}^*$ with synchronized initial phase. Choose deviation strictly between zero and Nyquist. AM with zero index produces no audio information. The Gaussian frequency pulse approximates an impulse response with standard deviation $\sqrt{\ln 2}/(2\pi BT)$ in symbols and support ±2 symbols. It leaves intentional intersymbol interference in the soft discriminator output. This causes nonzero GFSK EVM even when every bit is correct. FSK EVM measures the normalized discriminator output relative to ±1 and does not represent a PSK constellation. BER and symbol EVM are undefined for analog modulation.

The rectangular receiver averages the samples in each symbol. For the root-raised-cosine option the transmitter places the following pulse at symbol centers with time $t$ in symbols, truncates at ±6 symbols and normalizes its discrete energy to the number of samples per symbol.

$$h(t)=\frac{\sin(\pi t(1-\beta))+4\beta t\cos(\pi t(1+\beta))}{\pi t(1-(4\beta t)^2)}.$$

The implementation evaluates limits at zero and $|4\beta t|=1$. The coherent receiver applies the matched filter and corrects the finite-pulse self-interference using a banded Cholesky solution of $H^T H y=H^T x$, with one column of $H$ per shifted pulse. The matrix accounts for pulse truncation at capture boundaries. It contains only the known shaping response. A missing symbol at a delayed capture edge may still contribute a tail. In DSSS the oversampling setting means samples per chip and the bit rate is $f_s/(L\,\mathrm{sps})$ for $L$ chips per bit. In OFDM the gross bit rate is $2Kf_s/(K+N_\mathrm{CP})$ for $K$ carriers. OFDM has no pilot tones, reserved DC bin or guard band.

## Interference

Each source has its own seed, frequency, phase, onset and duration. Within the onset-to-end window, before propagation, its mean power is $10^{(P_\mathrm{signal,dB}+\mathrm{JSR})/10}$. This includes gaps between pulses. Lower duty at fixed JSR therefore increases the on-pulse level. A zero-duration setting runs to the end. A gate with no active samples produces zero power. The measured full-record JSR can change with gate length, path loss or coherent summation across sources.

| Source | Construction |
| --- | --- |
| PN | Piecewise constant chips at the requested rate, capped at the sample rate |
| CW | Single rotating complex phasor |
| Multitone | Five equal tones from −BW/2 to BW/2 with seeded starting phases |
| Gaussian | Independent Gaussian I and Q components |
| Band-limited | Circular Gaussian spectral coefficients confined to the requested band, then inverse FFT |
| Colored | Same band limit with power weighted by inverse absolute bin index, regularized at one bin |
| Recording | Cyclic playback of an internally generated complex Gaussian segment |
| Chirp | Linear sweep from −sweep/2 to +sweep/2 about the carrier, phase-continuous at each period |
| Wandering | Sinusoidal frequency deviation with peak sweep/2 |
| Pulsed | Gaussian noise gated periodically by the pulse interval and duty |
| Impulse | Independent Bernoulli gates on Gaussian samples with probability given by duty |
| Co-channel, adjacent | Independent QPSK using interpolated RRC shaping with roll-off 0.35 and symbol rate BW/1.35. Center offset sets actual overlap |

The FFT-based noise sources use the next power-of-two synthesis interval and retain the requested number of samples. Finite record truncation can spread energy beyond the ideal support. Per-burst power calibration slightly conditions all finite Gaussian draws.

### PN options

PRNG chips have independent bipolar I and Q scaled by $1/\sqrt{2}$. MLS uses a binary maximal-length feedback register. Gold combines two streams of odd register order using a decimation factor of three on one stream. The seed initializes nonzero states. Pattern chips follow the supplied binary string. Binary chips occupy the real axis and map to ±1.

The configured length selects the smallest MLS period of at least that size, or the smallest odd-order period for Gold. Repetition restarts after the requested chip count, even if that truncates a native period. With repetition disabled, PRNG chips continue, MLS and Gold follow their native periods, and a supplied pattern cycles naturally. An offset of +1 in the reference starts at the next chip, or the next sample for a recording. The other source types have no chip-position control. Short register periods can give identical codes for different seeds. All generators are educational synthetic models with explicitly supplied initial conditions.

## Numerical validation

Run `npm test -- src/tests/signals.test.ts`. The modem tests use noise-free recovery, including a nonzero carrier offset, a 67° phase and a nonintegral number of symbol intervals. They require zero bit errors for all digital schemes, absolute error below $10^{-9}$ for recovered analog samples and for digital soft symbol components except GFSK, and power agreement within $10^{-10}$ in linear units. Additional cases cover the six payloads, singular and endpoint roll-offs, incomplete blocks and silent OOK.

For coherent BPSK and Gray QPSK with rectangular pulses, noise samples have variance $N_0/2$ on each axis, $E_b=P\,\mathrm{sps}/\log_2 M$, and

$$p_b=\tfrac12\operatorname{erfc}(\sqrt{E_b/N_0}).$$

The UI reports sample SNR. To reproduce an $E_b/N_0$ setting, subtract $10\log_{10}(\mathrm{sps}/\log_2 M)$ dB to obtain sample SNR. The independent modem test uses 262,144 samples, four samples per symbol, data seed 1042, noise seed 0x4ba523 plus the integer dB setting, and the same noise draw for both schemes at each setting. The tolerance is five binomial standard errors $5\sqrt{p_b(1-p_b)/N_b}$.

| Modulation | Eb/N0 (dB) | Errors / bits | Measured BER | Theory | Difference (σ) |
| --- | --- | --- | --- | --- | --- |
| BPSK | 0 | 5,202 / 65,536 | 0.0793762 | 0.0786496 | +0.69 |
| BPSK | 3 | 1,600 / 65,536 | 0.0244141 | 0.0228784 | +2.63 |
| BPSK | 6 | 143 / 65,536 | 0.0021820 | 0.0023883 | −1.08 |
| QPSK | 0 | 10,171 / 131,072 | 0.0775986 | 0.0786496 | −1.41 |
| QPSK | 3 | 3,021 / 131,072 | 0.0230484 | 0.0228784 | +0.41 |
| QPSK | 6 | 306 / 131,072 | 0.0023346 | 0.0023883 | −0.40 |

The interference suite checks 13 source powers within $10^{-9}$ dB of +25.5 dB JSR. It also tests CW phase, gating, band confinement, the chirp frequency law, sequence offsets, seed independence and every nonzero shift-register state for orders 2 through 17. These test fixtures validate this discrete-time model. They cannot establish RF hardware fidelity.
