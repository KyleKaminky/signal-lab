import type { Lesson } from '../types'
import { read, receiver, widrow, wireless } from './reading'

export const tracking: Lesson[] = [
  {
    slug: 'a-fraction-of-a-sample',
    lab: 'interference',
    title: 'A fraction of a sample',
    lead: 'The reference has the right signs, in the right order. It arrives one sample late. Watch what happens when the I value first changes sign.',
    intro: [
      'The receiver takes a million IQ samples per second. One sample is one microsecond. At 125,000 chips per second, every chip lasts eight samples. The first two chips happen to share the same I value. At sample zero the late copy has yet to arrive, so the simulator fills that gap with zero.',
    ],
    demo: {
      title: 'Line up the changes of sign',
      setup: { jsr: 20, timing: 1 },
      keys: ['timing', 'chipRate'],
      charts: [8, 3],
      readings: [3, 6, 4, 13],
      task: 'Inspect samples 16 and 17. Where would you expect a spike in the output? Change **Delay error** from 1 to 0.25 samples, then to zero. Keep **Chip rate** at 125 k/s.',
      compare: [
        { label: 'One sample', values: { timing: 1, chipRate: 0 } },
        { label: 'Quarter sample', values: { timing: 0.25, chipRate: 0 } },
      ],
    },
    sections: [
      {
        title: 'One large error at the edge',
        paragraphs: [
          'At sample 16 the orange I value changes sign. The yellow copy is still positive. Subtract a positive value from an equally large negative one and the result has twice the magnitude. One sample later the two agree again.',
          'A constant phase correction would rotate the samples that already agree. To fix the problem at the transition, the receiver needs the reference value at the right time.',
        ],
      },
      {
        title: 'How long is a quarter sample?',
        paragraphs: [
          'Here it’s 250 nanoseconds. No sample was recorded at that instant. The simulator estimates the value between samples from 16 neighboring values. This is **interpolation**. The estimate can ripple near an abrupt change, so read the dots as sampled values.',
          'Keep the error at 0.25 samples and raise Chip rate to 500 k/s. Now a chip lasts two samples. The same timing error spans an eighth of a chip instead of a thirty-second. Depth falls from about 17 dB to 11 dB.',
        ],
        example: { label: 'Shorter chips, same delay', values: { timing: 0.25, chipRate: 2 } },
      },
    ],
    derivation: {
      title: 'Estimate the loss for a whole sample',
      paragraphs: [
        'Suppose each chip lasts $M$ samples. With a one-sample delay, only one sample per chip compares two different chips. For independent, zero-mean chips, the mean squared difference at those positions is twice the original chip power.',
      ],
      formula: '\\frac{P_{\\rm residual}}{P_{\\rm interference}}\\approx\\frac{2}{M}',
      after: [
        'For $M=8$ this leaves one quarter of the power, about 6 dB of depth. The estimate averages over random chips and ignores the record boundary. Fractional delays depend on the interpolation filter too.',
      ],
    },
    check: {
      question: 'What should happen on the flat part of a chip with a one-sample delay?',
      answers: [
        {
          text: 'The copies cancel wherever the current and previous samples agree.',
          why: 'On that part of the chip, either sample is the value you need.',
        },
        {
          text: 'Every output sample has twice the original magnitude.',
          why: 'A doubled interference component occurs only where that component and its delayed copy have opposite signs.',
        },
        {
          text: 'A constant rotation accumulates across the chip.',
          why: 'The delay changes which value is used. A frequency offset would cause progressive rotation.',
        },
      ],
      correct: 0,
    },
    challenge: {
      solution: { chipRate: 2, timing: 0.05 },
      task: 'Set Chip rate to 500 k/s. Keep a positive Delay error and bring Residual gap below 0 dB.',
      hint: 'Try 0.10 samples first. If the residual is still stronger than the message, reduce the delay by one slider step.',
      verify: (v, w) => v.chipRate === 2 && v.timing > 0 && read(w, 'Residual gap') < 0,
      success: 'At 0.05 samples the error is 50 nanoseconds. That is one fortieth of a chip at this rate.',
    },
    sources: [
      {
        title: 'Julius O. Smith III · Interpolation of Uniformly Spaced Samples',
        url: 'https://www.dsprelated.com/freebooks/pasp/Interpolation_Uniformly_Spaced_Samples.html',
      },
      wireless,
    ],
  },
  {
    slug: 'which-noise-can-you-cancel',
    lab: 'interference',
    title: 'Which noise can you cancel?',
    lead: 'Two sources produce noise with the same average power and the same flat spectrum. Could one stand in for the other during subtraction?',
    intro: [
      'The interferer is now Gaussian noise. The reference contains either those same samples or an independently generated sequence. We also add a separate noise source to the reference. **Reference SNR** compares the selected sequence with this added noise.',
    ],
    demo: {
      title: 'Compare samples at the same instant',
      setup: { source: 2, method: 2, refNoise: 1, refSnr: 40, seedError: 1 },
      keys: ['seedError', 'refSnr'],
      charts: [9, 2],
      readings: [9, 7, 3, 4],
      task: 'Predict the shape of the purple cloud if both inputs carry the same samples. Change **Noise sequence** from **Independent** to **Same**. Then lower Reference SNR from 40 to 0 dB.',
      compare: [
        { label: 'Independent', values: { seedError: 1, refSnr: 40 } },
        { label: 'Same sequence', values: { seedError: 0, refSnr: 40 } },
      ],
    },
    sections: [
      {
        title: 'Read one point in the cloud',
        paragraphs: [
          'For each dot, the horizontal position gives the actual interference I sample and the vertical position gives the reference I sample at that instant. Matching pairs fall on a rising diagonal. Independent samples spread out in both directions.',
          'The receiver lacks access to the isolated interference. **Correlation** compares the supplied reference with the entire received mixture, using both I and Q. A value near one means a strong linear relationship. The message and receiver noise keep it below one even with a clean copy.',
        ],
      },
      {
        title: 'Why the fit shrinks',
        paragraphs: [
          'At 0 dB Reference SNR the added noise carries as much power as the sequence. Subtracting the full copy would exchange one noise contribution for another of about equal power.',
          'With Same selected, the scalar fit uses about half of the copy. That leaves half the original amplitude and introduces half the added noise amplitude. The two independent powers add to one quarter plus one quarter. That halves the total unwanted power, about 3 dB of cancellation.',
        ],
        example: { label: 'Equal noise powers', values: { seedError: 0, refSnr: 0 } },
      },
    ],
    derivation: {
      title: 'Where the half comes from',
      paragraphs: [
        'Give the interference unit power and call the independent reference noise power $N$. If you subtract a real fraction $a$ of the noisy copy, the expected residual power is $P(a)$.',
      ],
      formula: 'P(a)=(1-a)^2+a^2 N,\\qquad a_{\\rm best}=\\frac{1}{1+N}',
      after: [
        'At 10 dB Reference SNR, $N=0.1$, giving $a\\approx0.909$. Compare this with Fit magnitude. The finite sample estimate can differ slightly.',
      ],
    },
    python:
      'from random import Random\nfrom math import log10\n\n# Real samples suffice to check the equal-power case.\nrng = Random(1042)\nnoise = [rng.gauss(0, 1) for _ in range(20000)]\nref = [v + rng.gauss(0, 1) for v in noise]\na = sum(x*y for x, y in zip(ref, noise)) / sum(x*x for x in ref)\nbefore = sum(y*y for y in noise)\nafter = sum((y - a*x)**2 for x, y in zip(ref, noise))\nprint(round(a, 2), round(10 * log10(before / after), 1))',
    check: {
      question: 'The reference is independent. What happens if its SNR rises from 20 to 60 dB?',
      answers: [
        {
          text: 'Depth rises by exactly 40 dB.',
          why: 'Cleaning the independent sequence does not make it predict the interference samples.',
        },
        {
          text: 'The fitted magnitude approaches one.',
          why: 'A near-unit multiplier requires a close sample match in this setup. Equal average powers alone are insufficient.',
        },
        {
          text: 'The fit remains near zero.',
          why: 'The receiver still finds little common structure. A small nonzero fit can arise from chance alignment.',
        },
      ],
      correct: 2,
    },
    challenge: {
      solution: { seedError: 0, refSnr: 18 },
      task: 'Get zero Wrong bits using a reference with at most 19 dB SNR. Reach at least 18 dB of Depth.',
      hint: 'First make the cloud diagonal. Then raise the reference quality in 1 dB steps from 15 dB.',
      verify: (v, w) => v.refSnr <= 19 && read(w, 'Depth') >= 18 && read(w, 'Wrong bits') === 0,
      success:
        'A noisy observation of the same samples was enough to recover this message. A cleaner independent sequence gave no such advantage.',
    },
    sources: [widrow, receiver],
  },
  {
    slug: 'echoes-need-more-taps',
    lab: 'interference',
    title: 'Echoes need more taps',
    lead: 'A reflected copy of the interference arrives five samples after the direct path. Will a filter with five adjustable weights reach it?',
    intro: [
      'The orange stems show what would arrive if the interferer sent a single unit pulse. This is the channel’s **impulse response**. The direct path arrives at delay zero. The echo has half its amplitude and a 60° rotation. The plot shows magnitudes.',
    ],
    demo: {
      title: 'Fit the direct path and the echo',
      setup: { source: 2, method: 3, echo: 5, length: 5 },
      keys: ['length', 'echo'],
      charts: [5, 2],
      readings: [15, 3, 4],
      task: 'Find the last yellow cross on the delay axis. Predict which orange stem it can reach. Increase **Tap count** from five to six. Check **Tap error** and **Wrong bits**.',
      compare: [
        { label: 'Five taps', values: { echo: 5, length: 5 } },
        { label: 'Six taps', values: { echo: 5, length: 6 } },
      ],
    },
    sections: [
      {
        title: 'Count from zero',
        paragraphs: [
          'A **tap** multiplies one reference sample by a complex weight. Tap zero uses the current sample, tap one uses the previous sample and so on. Five taps cover delays 0 through 4. The sixth reaches the echo.',
          'The receiver fits the weights together over 4,096 samples. It adds their contributions to reconstruct the interference and subtracts that sum. A filter that looks back over a fixed number of samples like this is a **finite impulse response** (FIR) filter.',
        ],
      },
      {
        title: 'Why the extra tap makes a jump',
        paragraphs: [
          'The source sends independent noise samples. Knowing the four most recent past samples tells you little about the fifth. Until the filter includes it, most of the echo remains.',
          'Now try eight taps. Each extra weight can fit a chance relationship in the training data. **Tap error** compares the squared differences of all fitted and true complex weights with total true weight energy. Lower is better. Here it rises slightly from about −48 to −46 dB.',
        ],
        example: { label: 'Two spare taps', values: { echo: 5, length: 8 } },
      },
    ],
    derivation: {
      title: 'Predict the five-tap result',
      paragraphs: [
        'Give the direct path unit power. The echo contributes $0.5^2=0.25$. With independent noise samples those powers add on average. If you remove only the direct path, the remaining fraction is $0.25/1.25$.',
      ],
      formula: 'D=10\\log_{10}(1.25/0.25)\\approx7.0\\,\\text{dB}',
      after: [
        'A repeating tone would give a different result. Its delayed copy is another version of the same tone, so a single complex multiplier could model both paths together.',
      ],
    },
    check: {
      question:
        'The direct path arrives at zero and an echo arrives at delay 3. How many consecutive taps cover both?',
      answers: [
        {
          text: 'Two, because there are two arrivals.',
          why: 'A filter with two consecutive taps sees delays zero and one. A different design could select just the two known delays.',
        },
        {
          text: 'Four, for delays 0, 1, 2 and 3.',
          why: 'The middle taps may end up close to zero. Their positions still count.',
        },
        {
          text: 'Three, because the delay is three.',
          why: 'The first tap belongs to the current sample. Three taps stop at delay two.',
        },
      ],
      correct: 1,
    },
    challenge: {
      solution: { echo: 7, length: 8 },
      task: 'Set Echo delay to seven samples. Use the shortest filter that covers the echo. Get Tap error below −40 dB.',
      hint: 'Include a weight for delay zero. The last yellow cross should sit on the echo, with no crosses to its right.',
      verify: (v, w) => v.echo === 7 && v.length === v.echo + 1 && read(w, 'Tap error') < -40,
      success:
        'Eight taps span delays zero through seven. Only the first and last need substantial weight for this channel.',
    },
    sources: [wireless, receiver],
  },
  {
    slug: 'tracking-a-moving-path',
    lab: 'interference',
    title: 'Learning as the path changes',
    lead: 'A fit that works near the start of a message can make things worse halfway through. How fast should a receiver update its estimate?',
    intro: [
      'The interferer now rotates relative to the reference. At 50 Hz it makes a full turn every 20 milliseconds. The whole capture lasts 32.768 milliseconds. A single fixed correction has to cover more than one full turn.',
    ],
    demo: {
      title: 'Follow the rotating interference',
      setup: { method: 2, length: 1, drift: 50, rate: 0.02 },
      keys: ['method', 'drift', 'rate'],
      charts: [6, 2],
      readings: [3, 12, 4, 13],
      task: 'Predict where a fixed correction will fail. Follow **Depth** across the time axis. Change **Method** from **Scalar** to **NLMS**, then raise **Step size** from 0.02 to 0.1. Check the whole burst as well as **First 10 dB**.',
      compare: [
        { label: 'Fixed fit', values: { method: 2, drift: 50 } },
        { label: 'Updating fit', values: { method: 4, drift: 50, rate: 0.02 } },
      ],
    },
    sections: [
      {
        title: 'Why depth goes negative',
        paragraphs: [
          'Scalar fits one number to the first 4.096 ms. Ten milliseconds after the middle of that interval, the interference points the other way. Subtracting the old estimate now adds to the interference. Negative depth means the residual score is worse than leaving the input alone.',
        ],
      },
      {
        title: 'A quick start can cost you later',
        paragraphs: [
          '**Normalized least mean squares** (NLMS) starts with a zero weight. Each sample nudges that weight using the latest difference between the received mixture and its prediction. Step size controls the nudge.',
          'First 10 dB reports the end of the first of three consecutive blocks at or above 10 dB. Each full block lasts 0.171 ms. Raising the step from 0.02 to 0.1 gets there one block earlier, but the total mistakes rise from 11 to 148.',
          'Larger steps also react to the message and noise. The lab reduces the depth score when an estimate suppresses the wanted signal. Check symbol spread and bit errors before choosing the fastest response.',
        ],
        example: { label: 'Fast updates', values: { method: 4, drift: 50, rate: 0.1 } },
      },
    ],
    derivation: {
      title: 'One update with a single tap',
      paragraphs: [
        'Let $x$ be the reference, $h$ the weight and $e$ the received sample minus $hx$. The star reverses the reference angle. The step size is $\\mu$, and $\\epsilon$ keeps the denominator positive.',
      ],
      formula: 'h_{\\rm next}=h+\\mu\\frac{e x^*}{|x|^2+\\epsilon}',
      after: [
        'With $x=1$, $e=0.5$ and a negligible stabilizer, a step of 0.02 adds about 0.01 to the weight. Dividing by reference power keeps a louder reference from making the update disproportionately large.',
      ],
    },
    check: {
      question:
        'One setting reaches 10 dB sooner but gives more bit errors over the burst. What does that tell you?',
      answers: [
        {
          text: 'The early threshold and sustained recovery measure different things.',
          why: 'Crossing the threshold rewards a quick start. Errors count every decision, including those after the initial adjustment.',
        },
        {
          text: 'The error count excludes the training samples.',
          why: 'This receiver scores the entire burst. The earliest samples count too.',
        },
        {
          text: 'The fastest step must have reached the best final estimate.',
          why: 'A large step can continue following unwanted fluctuations after it catches the rotation.',
        },
      ],
      correct: 0,
    },
    challenge: {
      solution: { method: 4, drift: 100, rate: 0.03 },
      task: 'At a Rotation rate of 100 Hz use NLMS to reach at least 23 dB of overall Depth with no more than 10 Wrong bits.',
      hint: 'Try Step size between 0.020 and 0.040. Look for the compromise between late tracking and noisy updates.',
      verify: (v, w) =>
        v.method === 4 && v.drift === 100 && read(w, 'Depth') >= 23 && read(w, 'Wrong bits') <= 10,
      success:
        'This setting follows a full rotation every 10 ms while keeping errors low on the measured burst.',
    },
    sources: [
      widrow,
      {
        title: 'MathWorks · Signal Enhancement Using LMS and NLMS Algorithms',
        url: 'https://www.mathworks.com/help/dsp/ug/enhance-a-signal-using-lms-and-normalized-lms-algorithms.html',
      },
    ],
  },
  {
    slug: 'when-the-converter-clips',
    lab: 'interference',
    title: 'When the converter clips',
    lead: 'The reference is exact again. The receiver still loses nearly half the bits. What happened before subtraction?',
    intro: [
      'An **analog-to-digital converter** (ADC) assigns each input voltage a digital code. Here I and Q each have a range from −1 to +1 volt. Anything beyond that range gets the nearest extreme code. This is **clipping**.',
    ],
    demo: {
      title: 'Decide where to subtract',
      setup: { jsr: 24, bits: 2, chipRate: 1 },
      keys: ['stage', 'bits', 'rxGain'],
      charts: [7, 2],
      readings: [11, 10, 4, 13],
      task: 'Compare the blue input with the yellow digitized samples. Which will save more bits at 0 dB **Receiver gain**? Try raising **Resolution** to 16 bits, then try **Before ADC** with 8 bits.',
      compare: [
        { label: 'After, 8 bits', values: { stage: 0, bits: 2 } },
        { label: 'After, 16 bits', values: { stage: 0, bits: 4 } },
        { label: 'Before, 8 bits', values: { stage: 1, bits: 2 } },
      ],
    },
    sections: [
      {
        title: 'Two voltages, one code',
        paragraphs: [
          'Imagine a +3 V interference sample. With a wanted contribution of +0.2 V, the input is +3.2 V. With −0.2 V, it is +2.8 V. Both inputs exceed +1 V. The output code is identical even though the message changed sign.',
          'Extra bits give finer steps inside the same voltage limits. **Clipped** counts a sample pair whenever I or Q exceeds a limit. The trace shows just I. **Peak input** checks both components across the full burst.',
        ],
      },
      {
        title: 'Leave room for the peaks',
        paragraphs: [
          'Before ADC assumes ideal subtraction ahead of all receiver hardware. The converter now sees only the message and noise. A practical analog circuit would introduce its own errors.',
          'Try After ADC again with 8 bits. At −15 dB Receiver gain the peak falls from 4.09 V to about 0.73 V. Digital subtraction now works because the input stayed in range. Turn the gain down further and the wanted signal occupies fewer codes. Watch Output EVM for the cost.',
        ],
        example: { label: 'Lower gain before conversion', values: { stage: 0, bits: 2, rxGain: -15 } },
      },
    ],
    derivation: {
      title: 'Estimate the required gain',
      paragraphs: [
        'For a peak $V_p$ and converter limit $V_{\\max}$, choose a voltage multiplier no larger than $V_{\\max}/V_p$. Convert that ratio to a gain in dB.',
      ],
      formula: 'G\\le20\\log_{10}(1/4.09)\\approx-12.2\\,\\text{dB}',
      after: [
        'An 8-bit converter divides the 2 V span into 256 bins of about 7.8 mV each. At 4 bits each bin is 125 mV. Very low gain can leave important changes inside a single bin.',
      ],
    },
    python:
      'from math import floor, log10\n\npeak = 4.09  # peak voltage at 0 dB gain\nlimit = 1.0\ngain = floor(20 * log10(limit / peak))\nfor db in (gain, gain + 1):\n    volts = peak * 10**(db / 20)\n    print(db, round(volts, 2), volts > limit)',
    check: {
      question: 'Which change lets the converter distinguish +2.8 V from +3.2 V with the same ±1 V limits?',
      answers: [
        {
          text: 'Double the number of bits after clipping.',
          why: 'Both voltages already map to the same code. More output digits cannot identify which input produced it.',
        },
        {
          text: 'Scale both inputs by one quarter before conversion.',
          why: 'They become 0.7 and 0.8 V. Both are in range and fall into distinct 8-bit bins.',
        },
        {
          text: 'Subtract 3 V from the digitized result.',
          why: 'The same arithmetic on identical codes still gives identical results.',
        },
      ],
      correct: 1,
    },
    challenge: {
      solution: { rxGain: -13 },
      task: 'Keep 8 bits and After ADC. Use the highest whole-dB Receiver gain that gives no clipping and zero Wrong bits. Keep Peak input between 0.90 V and 1 V.',
      hint: 'Divide the 1 V limit by the 4.09 V peak and convert the voltage ratio to dB. Round toward more attenuation.',
      verify: (v, w) =>
        v.bits === 2 &&
        v.stage === 0 &&
        read(w, 'Peak input') >= 0.9 &&
        read(w, 'Peak input') <= 1 &&
        read(w, 'Clipped') === 0 &&
        read(w, 'Wrong bits') === 0,
      success:
        'At −13 dB the peak is about 0.92 V. One more decibel would clip part of this recording. A new recording could need more headroom.',
    },
    sources: [
      {
        title: 'Walt Kester · Analog Devices MT-001, quantization noise and converter SNR',
        url: 'https://www.analog.com/media/en/training-seminars/tutorials/MT-001.pdf',
      },
      {
        title:
          'Kwak et al. · A Comparative Study of Analog/Digital Self-Interference Cancellation for Full Duplex Radios',
        url: 'https://arxiv.org/abs/1905.09616',
      },
    ],
  },
]
