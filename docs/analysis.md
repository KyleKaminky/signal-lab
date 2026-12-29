# Spectral analysis and correlation

For a complex FFT of $M$ samples, the analyzer uses a periodic window $w$ and a two-sided density

$$S[k]=\frac{\left|\sum_{m=0}^{M-1}x[m]w[m]e^{-j2\pi km/M}\right|^2}{f_s\sum_m w[m]^2}.$$

The displayed bins run from $-f_s/2$ to $f_s/2-f_s/M$ with DC in the center. Each value is $10\log_{10}S$ in dB/Hz relative to unit complex power per hertz. Zero power gives negative infinity. Integrating the density in **linear** units gives

$$\frac{f_s}{M}\sum_k S[k]=\frac{\sum_m |x[m]|^2w[m]^2}{\sum_m w[m]^2}.$$

A rectangular window yields ordinary mean sample power. Other windows weight samples unequally. Their integrated power can differ from the unweighted mean for finite, nonstationary records. A coherent tone of power $P$ has peak density $P/B_e$, with equivalent noise bandwidth $B_e=f_s\sum w^2/(\sum w)^2$. A periodic Hann window spans 1.5 bins in this measure.

The analyzer caps FFT length at the largest power of two fitting the record. It averages per-bin linear powers before conversion to dB. With multiple averages it spaces windows across the capture, rounding starts to the nearest sample and limiting overlap to about 50%. Per-bin maxima use the same windows. The waterfall computes a separate series of individual periodograms on the selected trace, in time order. Its FFT length is capped at 512 for display speed. The row count controls the density of sampled time positions, so a short event can fall between rows.

For received samples $x$ and reference $y$ the lag plot shows

$$|\rho[\ell]|=\frac{|\sum_k x[k]\,y^*[k-\ell]|}{\|x\|_2\|y\|_2}.$$

Both arrays are zero-extended for linear correlation. Positive lag means the received signal trails the reference. Full-record normalization reduces the peak if part of the signal falls outside the record. A zero-energy input makes correlation undefined. The marker denotes the first enabled interference path's direct delay. A delayed reference, additional paths or a periodic waveform can shift the strongest peak or produce several peaks.

The amplitude histogram counts I and Q separately at the ADC input. Its 96 equal-width bins span the largest absolute component in either direction, with a minimum half-range of $10^{-8}$. End bins include the extrema. Total counts equal twice the complex sample count.

## Validation

All 20 cases in `npm test -- src/tests/analysis.test.ts` passed. The checks cover all four window functions with weighted power error below $10^{-11}$, signed tones through Nyquist, rate scaling, Hann bandwidth and an independent 64-point direct DFT within $10^{-16}$ power/Hz. Display checks use $5\times10^{-5}$ dB tolerance for Float32 power averages, peak levels and eight time-ordered waterfall tones. Impulses at both lag extremes and direct products on a 1,733-sample capture agree with the FFT correlation within $10^{-7}$. Histogram counts and selected bins match exactly.
