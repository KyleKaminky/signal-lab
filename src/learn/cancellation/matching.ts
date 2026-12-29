import type { Lesson } from '../types'
import { read, widrow, receiver } from './reading'

export const matching: Lesson[] = [
  {
    slug: 'sharing-a-channel',
    lab: 'interference',
    title: 'Sharing a channel',
    lead: 'Two transmitters send different QPSK messages at the same time. The signal you want has one tenth the power of the other. How far apart in frequency do they need to be?',
    intro: [
      'The simulation lets you see the two signals separately. Green is the message you want. Orange is the other message, which we’ll call the **interferer**. The receiver gets their sum plus noise. It knows the timing and carrier phase of the green signal.',
    ],
    demo: {
      title: 'Move the other transmitter',
      setup: { source: 1, jsr: 10, method: 0 },
      keys: ['offset', 'jsr'],
      charts: [0, 1],
      readings: [2, 0, 14],
      task: 'Predict which reading will change if you increase **Separation** from 0 to 200 kHz. Watch the orange spectrum move, then check **Received gap** and **Input errors**.',
      compare: [
        { label: 'Same center', values: { offset: 0, jsr: 10 } },
        { label: 'Separate channels', values: { offset: 200, jsr: 10 } },
      ],
    },
    sections: [
      {
        title: 'Where the errors disappear',
        paragraphs: [
          'At 0 kHz the two signals occupy the same band. Some blue decisions land on the wrong side of an I or Q axis. At 200 kHz the blue dots cluster around four green crosses. Check the scale on the axes as the display adjusts.',
          'The orange signal still has ten times the power. What changed is how much of it passes through the filter that the receiver uses to measure each green symbol. This **matched filter** favors the shape and frequency of the wanted pulse.',
        ],
      },
      {
        title: 'Try a partial overlap',
        paragraphs: [
          'At 125 kHz, each center is outside the strongest part of the other signal. Their edges still overlap. On this capture the receiver makes 545 mistakes in 8,192 bits, about 6.65%.',
          'If both signals must stay at 0 kHz, a filter that removes all the orange frequencies would also remove the green message. A copy of the orange waveform would give the receiver another way to separate them.',
        ],
        example: { label: '125 kHz apart', values: { offset: 125, jsr: 10 } },
      },
    ],
    derivation: {
      title: 'Estimate the occupied band',
      paragraphs: [
        'Here each transmitter sends 125,000 symbols per second. The pulse has a roll-off factor of 0.35, so its transition regions add 35% to the nominal bandwidth. Call the symbol rate $R$ and the roll-off $\\alpha$.',
      ],
      formula: 'B=(1+\\alpha)R=1.35\\times125\\,\\text{kHz}=168.75\\,\\text{kHz}',
      after: [
        'Each ideal spectrum extends about 84.4 kHz on either side of its center. Real filters here have finite length. Expect some leakage beyond those edges. Errors can also disappear before the edges fully separate.',
      ],
    },
    check: {
      question: 'At 200 kHz separation, why can the power gap remain at +10 dB while errors drop?',
      answers: [
        {
          text: 'The frequency shift reduces the orange signal’s total power.',
          why: 'Its spectrum slides along the frequency axis while its total power stays fixed.',
        },
        {
          text: 'Much less orange energy reaches the symbol decisions.',
          why: 'The power meter covers the full sampled band. The matched filter favors a narrower region around 0 kHz.',
        },
        {
          text: 'The receiver has decoded and removed the second message.',
          why: 'Cancellation is off. Only the green message is decoded.',
        },
      ],
      correct: 1,
    },
    challenge: {
      solution: { jsr: 20, offset: 150 },
      task: 'Raise Power gap to +20 dB. Get Input errors down to five or fewer while keeping Separation at or below 160 kHz.',
      hint: 'Begin with the centers 125 kHz apart and move the orange spectrum in 5 kHz steps. Count errors across all 8,192 bits.',
      verify: (v, w) => v.jsr === 20 && v.offset <= 160 && read(w, 'Input errors') <= 5,
      success:
        'You found enough separation for this capture. Another message or a different noise sample could move the threshold.',
    },
    sources: [
      {
        title: 'MIT 6.02 · Modulation and Demodulation, chapter 14',
        url: 'https://ocw.mit.edu/courses/6-02-introduction-to-eecs-ii-digital-communication-systems-fall-2012/2ab9b67e8fccafa520dac8033003b289_MIT6_02F12_chap14.pdf',
      },
    ],
  },
  {
    slug: 'the-power-gap',
    lab: 'interference',
    title: 'The power gap',
    lead: 'An interferer has 100 times the power of your signal. How tall should its waveform look?',
    intro: [
      'Both signals now sit at 0 kHz. The interferer switches between four possible IQ points. It holds each point for eight samples. Each short interval is a **chip**. The signs of I and Q come from a repeatable sequence.',
    ],
    demo: {
      title: 'Compare amplitude with power',
      setup: { method: 0, jsr: 0 },
      keys: ['jsr'],
      charts: [11, 10],
      readings: [5, 16, 0, 17],
      task: 'Raise **Power gap** to +20 dB. Predict the **RMS ratio** before you look. The waveform plot shows only I, so use the meter to compare both components over the full capture.',
      compare: [
        { label: 'Equal power', values: { jsr: 0 } },
        { label: '100× power', values: { jsr: 20 } },
      ],
    },
    sections: [
      {
        title: 'The square matters',
        paragraphs: [
          'The power gap is often called the **jammer-to-signal ratio** (JSR). A positive value means the interference is stronger. At 0 dB their average powers are equal.',
          'To measure the typical size of an IQ sample, square its magnitude, average those squares and take the square root. That gives the root mean square (RMS) amplitude. With 100 times the power, the orange signal has $\\sqrt{100}=10$ times the RMS amplitude.',
        ],
      },
      {
        title: 'When bit errors stop counting the difference',
        paragraphs: [
          'In the bit plot, look for cyan dots on the opposite level from the green trace. Only the first 80 bits fit here. The meters count all 8,192.',
          'Move from +10 to +30 dB. The error count stays near half. Once the orange chips dominate both decisions, making them larger rarely changes which side of an axis a sample lands on.',
          'The distinction matters when you try to remove those chips. At +30 dB you must remove 99.9% of the interference power just to bring it level with the wanted signal.',
        ],
        example: { label: '1,000× power', values: { jsr: 30 } },
      },
    ],
    derivation: {
      title: 'Convert a gap in either direction',
      paragraphs: [
        'Let $G$ be the gap in dB. Use $P$ for mean power and $A$ for RMS amplitude, with subscripts $j$ for interference and $s$ for signal.',
      ],
      formula: '\\frac{P_j}{P_s}=10^{G/10},\\qquad \\frac{A_j}{A_s}=10^{G/20}',
      after: [
        'A gap of −10 dB gives a power ratio of 0.1 and an amplitude ratio of about 0.316. The minus sign tells you which signal is weaker.',
      ],
    },
    check: {
      question: 'You halve the amplitude of every interference sample. What happens to the gap?',
      answers: [
        {
          text: 'It falls by about 3 dB.',
          why: 'That would halve power. Halving amplitude cuts power by a factor of four.',
        },
        {
          text: 'It falls by half its original dB value.',
          why: 'Multiplying amplitude by a fixed factor adds a fixed change in dB, regardless of the starting gap.',
        },
        {
          text: 'It falls by about 6 dB.',
          why: 'The new power is one quarter of the old power. Ten times the base-10 logarithm of 0.25 is about −6.',
        },
      ],
      correct: 2,
    },
    challenge: {
      solution: { jsr: -12 },
      task: 'Make the orange RMS amplitude about one quarter of the green one. Aim for an RMS ratio between 0.24 and 0.26.',
      hint: 'One quarter of the amplitude means one sixteenth of the power. Try two successive 6 dB decreases from equal power.',
      verify: (_, w) => read(w, 'RMS ratio') >= 0.24 && read(w, 'RMS ratio') <= 0.26,
      success: 'The power ratio is close to 0.063. The amplitude ratio is its square root.',
    },
    sources: [
      {
        title: 'NIST Guide to the SI · Chapter 8, section 8.7, Logarithmic quantities and units',
        url: 'https://www.nist.gov/pml/special-publication-811/nist-guide-si-chapter-8',
      },
    ],
  },
  {
    slug: 'subtracting-a-known-waveform',
    lab: 'interference',
    title: 'Subtracting a known waveform',
    lead: 'The message and chips overlap completely. This time you have the sequence that generated the orange chips. Can you recover the bits without moving either signal?',
    intro: [
      'The receiver can generate a second copy of the interfering waveform. That copy is the **reference**. Here the receiver knows the chip sequence, when it starts, its rate and its phase. The starting gain is correct and there are no echoes. The receiver still has to decide the message bits.',
    ],
    demo: {
      title: 'Replay the same 8,192 bits',
      setup: { jsr: 20, method: 0 },
      keys: ['method', 'gain'],
      charts: [3, 10],
      readings: [14, 4, 3, 13],
      task: 'Will the cyan output match the green wanted signal sample for sample? Change **Method** from **Off** to **Subtract** with **Gain error** at 0 dB. Check the waveform and count the bit mistakes.',
      compare: [
        { label: 'Off', values: { method: 0, gain: 0 } },
        { label: 'Exact copy', values: { method: 1, gain: 0 } },
      ],
    },
    sections: [
      {
        title: 'What survives subtraction?',
        paragraphs: [
          'Try one I sample by hand. The message contributes 0.20, the interference adds 2.00 and receiver noise adds 0.03. The measured value is 2.23. Subtracting the known 2.00 leaves 0.23. Repeat the same operation on Q.',
          'The remaining 0.03 explains why the cyan trace wiggles around the green one. The dots can still land in the correct quadrants. **Output EVM** measures their distance from the ideal points even when every bit is right.',
        ],
      },
      {
        title: 'Read the infinity symbol',
        paragraphs: [
          '**Depth** measures how much the interference power falls. The simulation compares the interference that arrived with the waveform subtracted. An exact match leaves a zero difference, so the ratio is infinite. A receiver without the original interference samples could only estimate that depth.',
          'Now set Gain error to −6 dB. The reference supplies about half the required amplitude. That leaves half the interference amplitude and a quarter of its power. A +20 dB problem has become a +14 dB problem.',
        ],
        example: { label: 'Half-size copy', values: { method: 1, gain: -6 } },
      },
    ],
    derivation: {
      title: 'Keep track of the residual',
      paragraphs: [
        'Write $s$ for the message sample, $u$ for interference, $w$ for receiver noise and $x$ for the reference. The **residual** is the part $u-x$ left by subtraction.',
      ],
      formula: 'y=(s+u+w)-x=s+w+(u-x)',
      after: [
        'If $x=2u$, the residual is $-u$. Its power is unchanged. Subtracting too much can undo the benefit entirely.',
      ],
    },
    check: {
      question: 'Depth reads ∞ dB, but Output EVM is about 11%. What could account for both?',
      answers: [
        {
          text: 'Receiver noise remains after the chips cancel.',
          why: 'The copy contains the chips only. Receiver noise still moves the measured symbols.',
        },
        {
          text: 'An infinite depth guarantees every sample equals its clean value.',
          why: 'Depth compares the interference and its estimate. Other components do not enter that difference here.',
        },
        {
          text: 'Eleven percent of the bits are wrong.',
          why: 'EVM measures symbol displacement. Wrong bits counts decisions that crossed an axis.',
        },
      ],
      correct: 0,
    },
    challenge: {
      solution: { method: 1, gain: 0.25 },
      task: 'Use Subtract. Leave a positive Gain error and still reach at least 30 dB of Depth with zero Wrong bits.',
      hint: 'Start at +1 dB. Move toward zero in quarter-decibel steps. A 30 dB power reduction leaves about 3.16% of the amplitude.',
      verify: (v, w) => v.method === 1 && v.gain > 0 && read(w, 'Depth') >= 30 && read(w, 'Wrong bits') === 0,
      success:
        'The copy is slightly too large. Its error is small enough that every bit in this capture survives.',
    },
    sources: [widrow, receiver],
  },
  {
    slug: 'five-degrees-off',
    lab: 'interference',
    title: 'Five degrees off',
    lead: 'Your reference has exactly the right amplitude. A five-degree rotation is the only error. How much interference can that leave?',
    intro: [
      'Read the arrows as one IQ sample. We’ve rotated and scaled both together so that the actual interference points right and has length one. Yellow shows the reference. The cyan segment joining their tips is what subtraction leaves behind.',
    ],
    demo: {
      title: 'Measure the gap between two arrows',
      setup: { jsr: 30, phase: 5 },
      keys: ['phase', 'jsr'],
      charts: [4, 2],
      readings: [3, 6, 4, 13],
      task: 'Predict whether halving **Phase error** will halve residual power. Compare 5° with 2.5° at a +30 dB **Power gap**. Watch **Depth** and **Residual gap**.',
      compare: [
        { label: '5°', values: { phase: 5, jsr: 30 } },
        { label: '2.5°', values: { phase: 2.5, jsr: 30 } },
      ],
    },
    sections: [
      {
        title: 'A short segment can still be too long',
        paragraphs: [
          'At 5° the tips are about 0.087 units apart. That leaves just $0.087^2$, or about 0.76% of the original interference power. Depth reads 21.2 dB.',
          'But the interference started 1,000 times stronger than the message. Multiply 1,000 by 0.0076 and you get 7.6. The residual still has 7.6 times the wanted power. **Residual gap** gives that comparison in decibels, $30-21.2=8.8$ dB.',
        ],
      },
      {
        title: 'Try the other direction',
        paragraphs: [
          'Going from 5° to 2.5° shortens the segment by almost half. The power falls to about a quarter, a 6 dB improvement. Changing +5° to −5° reflects the yellow arrow across the I axis. Its distance from the orange tip stays the same.',
          'That symmetry applies to power. The exact number of wrong bits can differ. A rotated residual adds differently to each message symbol and noise sample.',
        ],
        example: { label: 'Mirror the reference', values: { phase: -5, jsr: 30 } },
      },
    ],
    derivation: {
      title: 'The length between two unit vectors',
      paragraphs: [
        'Let $\\phi$ be the angle between them. The reference tip is at $(\\cos\\phi,\\sin\\phi)$. Square the horizontal and vertical differences and add them to get the residual power fraction $r$.',
      ],
      formula: 'r=(1-\\cos\\phi)^2+\\sin^2\\phi=4\\sin^2(\\phi/2)',
      after: [
        'For small angles in radians, $r\\approx\\phi^2$. For 40 dB of depth, $r$ must be at most 0.0001. That gives about 0.01 radians, or 0.57°.',
      ],
    },
    python:
      'from math import radians, sin, log10\nfor angle in (5, 2.5, 1, 0.5):\n    fraction = 4 * sin(radians(angle) / 2)**2\n    depth = -10 * log10(fraction)\n    print(angle, round(depth, 1), round(30 - depth, 1))',
    check: {
      question: 'Hold Phase error at 5°. Lower the initial gap from +30 to +20 dB. What changes?',
      answers: [
        {
          text: 'Depth increases by 10 dB.',
          why: 'The two arrows still have the same angle. The fraction left over is unchanged.',
        },
        {
          text: 'Residual gap falls by 10 dB.',
          why: 'The same fraction of a tenfold weaker interference signal leaves a tenfold weaker residual.',
        },
        {
          text: 'Residual gap stays the same.',
          why: 'The wanted power stayed fixed while the interference power fell.',
        },
      ],
      correct: 1,
    },
    challenge: {
      solution: { phase: 0.5 },
      task: 'Keep Power gap at +30 dB. Find a nonzero Phase error that puts the residual at least 10 dB below the wanted signal.',
      hint: 'Look for −10 dB or less on Residual gap. You need 40 dB of Depth. Try the smallest nonzero angle on either side of zero.',
      verify: (v, w) => v.jsr === 30 && v.phase !== 0 && read(w, 'Residual gap') <= -10,
      success:
        'At half a degree the residual is about 11 dB below the wanted signal, even though the interferer started 30 dB above it.',
    },
    sources: [
      {
        title: 'Sahai et al. · On the Impact of Phase Noise on Active Cancellation in Wireless Full-Duplex',
        url: 'https://arxiv.org/abs/1212.5462',
      },
    ],
  },
  {
    slug: 'fitting-gain-and-phase',
    lab: 'interference',
    title: 'Fitting gain and phase',
    lead: 'The reference arrives 6 dB too small and rotated 20° counterclockwise. What one correction could fix both errors?',
    intro: [
      'Multiplying every reference sample by the same complex number can stretch and rotate it in one operation. That number is a **scalar**. Its magnitude sets the stretch. Its angle sets the rotation.',
    ],
    demo: {
      title: 'Estimate a correction from the mixture',
      setup: { jsr: 20, phase: 20, gain: -6 },
      keys: ['method', 'gain', 'phase', 'seed'],
      charts: [8, 2],
      readings: [7, 8, 3, 4],
      task: 'Predict the sign of the correction angle. Switch **Method** from **Subtract** to **Scalar**. Compare **Fit angle** and **Fit magnitude** with your prediction. The time plot shows the reference before correction.',
      compare: [
        { label: 'No adjustment', values: { method: 1, gain: -6, phase: 20 } },
        { label: 'Fit one number', values: { method: 2, gain: -6, phase: 20 } },
      ],
    },
    sections: [
      {
        title: 'Read the correction backwards',
        paragraphs: [
          'A −6 dB reference has about half the amplitude it needs. Multiply by about two. A +20° error needs a −20° correction. With capture seed 1042 the fit gives about 1.986 and −19.7°. Subtract alone uses the supplied copy unchanged, a multiplier of one at zero degrees.',
        ],
      },
      {
        title: 'Where did the estimate come from?',
        paragraphs: [
          'The receiver uses 4,096 sample pairs to choose the multiplier that makes the remaining energy as small as possible. This is a **least-squares fit**. A large part of the mixture follows the reference closely. It contributes consistently to the estimate.',
          'The message and receiver noise have no intended link to the chips. Over a finite recording some samples line up by chance. Try another **Capture seed**. The reference stays fixed while the message and receiver noise change. Expect the fit to move a little.',
          'This fit is applied to the whole recording, including those first samples. If the interference path changes halfway through, a single correction has to serve two different conditions.',
        ],
        example: { label: 'Repeat with seed 1043', values: { method: 2, gain: -6, phase: 20, seed: 1043 } },
      },
    ],
    derivation: {
      title: 'Compute the multiplier',
      paragraphs: [
        'Write $x_n$ for each reference sample and $d_n$ for the received mixture. The star conjugates the reference, reversing its angle. The numerator adds the mixture samples after that rotation and weighting.',
      ],
      formula: '\\hat h=\\frac{\\sum_n x_n^*d_n}{\\sum_n |x_n|^2+\\lambda}',
      after: [
        'If $d_n=h x_n$ alone and $\\lambda=0$, the reference energies cancel and the ratio returns $h$. The lab adds a small stabilizer $\\lambda$ equal to 0.001 times the average reference power.',
      ],
    },
    python:
      'from cmath import rect, phase\nfrom math import radians, degrees\n\n# Four interference samples. Isolate the effect of a bad copy.\nd = [1+1j, -1+1j, -1-1j, 1-1j]\nerror = rect(10**(-6/20), radians(20))\nx = [error * sample for sample in d]\n\n# With no message or noise, the inverse correction is exact.\ncross = sum(a.conjugate() * b for a, b in zip(x, d))\nh = cross / sum(abs(a)**2 for a in x)\nprint(round(abs(h), 3), round(degrees(phase(h)), 1))',
    check: {
      question:
        'The fitted magnitude is close to 0.5 and the fitted angle is +10°. Which error would that correct?',
      answers: [
        {
          text: 'Half amplitude and +10°.',
          why: 'That reference needs to grow and rotate clockwise. This correction would shrink it further.',
        },
        {
          text: 'Double amplitude and +10°.',
          why: 'The scale works. A second +10° rotation would increase the angle error to +20°.',
        },
        {
          text: 'Double amplitude and −10°.',
          why: 'Half of double restores the scale, and +10° reverses the original rotation.',
        },
      ],
      correct: 2,
    },
    challenge: {
      solution: { method: 2, gain: 6, phase: -30 },
      task: 'Use Scalar to correct a +6 dB Gain error and a −30° Phase error. Get at least 35 dB of Depth with zero Wrong bits.',
      hint: 'Enter the errors as given. The multiplier should be about half size with a positive angle. The receiver estimates it for you.',
      verify: (v, w) =>
        v.method === 2 &&
        v.gain === 6 &&
        v.phase === -30 &&
        read(w, 'Depth') >= 35 &&
        read(w, 'Wrong bits') === 0,
      success: 'One multiplier fits this path because the same gain and phase apply throughout the capture.',
    },
    sources: [widrow, receiver],
  },
]
