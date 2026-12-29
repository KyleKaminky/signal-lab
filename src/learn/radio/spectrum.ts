import type { Lesson } from '../types'

export const spectrum: Lesson[] = [
  {
    slug: 'sampling-and-aliasing',
    lab: 'fourier',
    title: 'Sampling and aliasing',
    lead: 'You record a 3,000 Hz test tone. The recording sounds like a 1,000 Hz tone. Which clue in the voltage readings might explain the change in pitch?',
    intro: [
      'The recorder saves one voltage reading, called a **sample**, at regular intervals. The yellow dots show those readings. Both curves initially start at a crest. A sine wave with this starting phase is called a **cosine**.',
    ],
    demo: {
      title: 'Two curves through the same dots',
      setup: { tone: 3000, rate: 4000, amount: 0 },
      keys: ['tone', 'rate', 'phaseA'],
      charts: [0],
      readings: [0, 1, 2],
      task: 'Follow the first five dots. Does either curve miss a dot? Predict what will happen to the orange curve when you raise Sample rate to 8,000 Hz.',
      compare: [
        { label: '4,000 samples/s', values: { tone: 3000, rate: 4000 } },
        { label: '8,000 samples/s', values: { tone: 3000, rate: 8000 } },
      ],
    },
    sections: [
      {
        title: 'What the recorder keeps',
        paragraphs: [
          'At 4,000 samples per second, a dot appears every 250 µs. Read the voltages from left to right. You get +1, 0, −1, 0, +1 volts. The slower orange wave completes one cycle during that millisecond. The faster cyan wave completes three.',
          'The recorder has no information about the extra turns between dots. A different frequency that produces the same samples is an **alias**. Even an hour of recording at this rate would leave the ambiguity intact.',
        ],
      },
      {
        title: 'Where the frequency folds',
        paragraphs: [
          'Half the sample rate is the **Nyquist frequency**. Here it’s 2,000 Hz. Imagine folding a frequency ruler at that mark. The 3,000 Hz tone sits 1,000 Hz above the fold, so it lands 1,000 Hz below the fold, at 1,000 Hz.',
          'Raise Sample rate to 8,000 Hz. The fold moves to 4,000 Hz, above the input. The lab hides the orange copy when it would match the input everywhere.',
        ],
      },
      {
        title: 'Protect a recording',
        paragraphs: [
          'For real voltage signals that can contain any frequency from zero up to a limit, sample at **more than twice** that limit. At exactly twice, the recorder takes two readings per cycle. Try 6,000 samples per second with A phase at −90°. Every dot lands on a zero crossing. The tone disappears from the recording.',
          'A recorder uses a filter ahead of the sampler to weaken signals above the wanted band. Leave room between the band edge and the fold for that filter to take effect. Once two signals land on the same dots, software alone cannot reliably tell them apart.',
        ],
        example: { label: 'Make the tone disappear', values: { tone: 3000, rate: 6000, phaseA: -90 } },
      },
    ],
    derivation: {
      title: 'Why these two cosines agree',
      paragraphs: [
        'Let $n$ count samples from zero. At 4,000 samples per second, a 3,000 Hz wave advances three quarters of a cycle per sample. That is a full turn forward and a quarter turn back. The cosine gives the same voltage for a quarter turn in either direction.',
      ],
      formula: String.raw`\cos\left(2\pi\frac{3n}{4}\right)=\cos\left(2\pi n-2\pi\frac{n}{4}\right)=\cos\left(2\pi\frac{n}{4}\right)`,
      after: [
        'Here $2\\pi$ is one turn in radians. These two particular cosine waves both begin at their positive peak. Other starting phases may require a phase change in the folded copy.',
      ],
    },
    python:
      'from math import cos, tau\nfor hz in (1000, 3000):\n    volts = [cos(tau * hz * n / 4000) for n in range(5)]\n    print(hz, [round(v) for v in volts])',
    check: {
      question:
        'A 3,500 Hz tone enters the same 4,000 samples/s recorder. Which lower frequency could produce its samples?',
      answers: [
        {
          text: '1,500 Hz',
          why: 'That is the distance from 3,500 Hz to the fold. Measure this same distance down from 2,000 Hz.',
        },
        { text: '2,000 Hz', why: 'This is the fold itself. Frequencies beyond it reflect to lower values.' },
        {
          text: '500 Hz',
          why: 'The tone lies 1,500 Hz above the fold. Subtract 1,500 from 2,000 to find the alias.',
        },
      ],
      correct: 2,
    },
    challenge: {
      solution: { rate: 6500 },
      task: 'Set Tone A to 3,000 Hz. Choose the lowest available Sample rate that puts the tone strictly below the fold.',
      hint: 'Watch Half sample rate. It needs to exceed 3,000 Hz. The control moves in steps of 500 samples per second.',
      verify: (v) => v.tone === 3000 && v.rate === 6500,
      success:
        'At 6,500 samples/s the fold is at 3,250 Hz, leaving 250 Hz of margin. A real recorder may need more room for its filter.',
    },
    sources: [
      {
        title: 'Analog Devices · MT-002, the Nyquist criterion (PDF)',
        url: 'https://www.analog.com/media/en/training-seminars/tutorials/mt-002.pdf',
      },
    ],
  },
  {
    slug: 'finding-the-tones',
    lab: 'fourier',
    title: 'Finding the tones',
    lead: 'A clean test tone has picked up a second whistle. On the scope, extra bumps appear between crests. How would you tell a colleague the frequency and strength of the whistle?',
    intro: [
      'The time plot shows the sum of two tones. The **spectrum** shows which frequencies make up the recording. Read its horizontal axis in hertz. Each vertical line marks an amplitude in volts.',
    ],
    demo: {
      title: 'From one trace to two peaks',
      setup: { tone: 1000, other: 2500, amount: 0.5, rate: 8000, length: 1 },
      keys: ['tone', 'other', 'amount'],
      charts: [0, 1],
      readings: [3, 10, 11],
      task: 'Which peak belongs to the whistle? Turn B amplitude down to zero. Bring it back to 0.5 V and move Tone B from 2,500 to 2,000 Hz.',
      compare: [
        { label: 'Tone A alone', values: { amount: 0 } },
        { label: 'Add the whistle', values: { tone: 1000, other: 2500, amount: 0.5 } },
      ],
    },
    sections: [
      {
        title: 'Read a peak in two directions',
        paragraphs: [
          'Choose **Add the whistle**. The taller line stands at 1,000 Hz and reaches 1 V. The shorter line stands at 2,500 Hz and reaches 0.5 V. Those are the two peak voltages you would measure by connecting the scope to each source separately.',
          'Move the whistle to 2,000 Hz. The “Bin near B” reading gives the closest frequency the instrument tested. “Level there” tells you how tall that line is. At 2,000 Hz, B completes exactly two cycles for every cycle of A. The combined shape repeats every millisecond. The right-hand line has moved left while its height stays the same.',
        ],
      },
      {
        title: 'How the instrument tests a frequency',
        paragraphs: [
          'Picture a row of test waves with known frequencies. Multiply the recorded samples by one test wave and add the products. A good match in frequency and phase makes many products positive. The test wave earns a large score.',
          'A matching tone could be a quarter cycle out of step and score zero. The instrument tests a second wave a quarter cycle away, then combines the two scores. That lets it measure amplitude at any starting phase.',
        ],
      },
      {
        title: 'Where the lines can appear',
        paragraphs: [
          'The **discrete Fourier transform** (DFT) does these comparisons at evenly spaced frequencies called **bins**. The **fast Fourier transform** (FFT) computes the DFT efficiently.',
          'The scope previews 4 ms. The FFT uses all 128 samples taken at 8,000 samples per second. Its bins are 8,000 ÷ 128 = 62.5 Hz apart. Both starting tones land exactly on bins. Try 2,530 Hz and look at the neighboring lines.',
        ],
        example: { label: 'Move the whistle off the grid', values: { tone: 1000, other: 2530, amount: 0.5 } },
      },
    ],
    derivation: {
      title: 'From two scores to volts',
      paragraphs: [
        'At a bin inside the range from zero to half the sample rate, call the cosine and sine scores $C$ and $S$. For a recording of $N$ real voltage samples with equal weights, the displayed peak amplitude is',
      ],
      formula: String.raw`A=\frac{2}{N}\sqrt{C^2+S^2}`,
      after: [
        'The factor of two combines the matching positive and negative frequency contributions of a real tone into one line. At zero and at half the sample rate, there is only one contribution and the factor is one.',
      ],
    },
    check: {
      question:
        'B drops from 0.5 V to 0.25 V at the same 2,500 Hz. What should change in the starting spectrum?',
      answers: [
        {
          text: 'The right-hand line falls to half its height.',
          why: 'The vertical scale measures peak voltage. Halving the amplitude halves that line.',
        },
        {
          text: 'The line moves left to 1,250 Hz.',
          why: 'Horizontal position tracks cycles per second. The whistle still completes 2,500 of them each second.',
        },
        {
          text: 'The line falls to one quarter of its height.',
          why: 'Power in a fixed load would fall to one quarter. The plot uses volts.',
        },
      ],
      correct: 0,
    },
    challenge: {
      solution: { other: 2000, amount: 0.25 },
      task: 'Keep the 1,000 Hz tone. Add a second tone at twice its frequency and one quarter of its peak voltage.',
      hint: 'Read Tone A’s 1 V peak on the spectrum. The two peaks should appear at 1,000 and 2,000 Hz.',
      verify: (v) => v.tone === 1000 && v.other === 2000 && Math.abs(v.amount - 0.25) < 1e-6,
      success:
        'The 2,000 Hz line reaches 0.25 V. A tone at twice the fundamental frequency is called the second harmonic.',
    },
    sources: [
      {
        title: 'MathWorks · Fast Fourier transform, single-sided amplitude spectrum',
        url: 'https://www.mathworks.com/help/matlab/ref/fft.html',
      },
    ],
  },
  {
    slug: 'resolving-close-signals',
    lab: 'fourier',
    title: 'Resolving close signals',
    lead: 'Two transmitters are 40 Hz apart. A short recording shows one broad peak. Would a bigger FFT let you see both transmitters?',
    intro: [
      'The plot magnifies the region around 1,000 Hz. Two equal tones at 1,000 and 1,040 Hz start together at a crest. The recorder takes 8,000 samples per second. You can change how many it keeps and how many points the FFT uses.',
    ],
    demo: {
      title: 'The same FFT, two recordings',
      setup: { tone: 1000, other: 1040, amount: 1, rate: 8000, length: 0, pad: 3 },
      keys: ['length', 'pad'],
      charts: [2],
      readings: [5, 6, 7],
      task: 'Compare the two setups below. Both use a 512-point FFT. Predict which one will show a dip between the two main peaks. Watch Record time as you switch.',
      compare: [
        { label: '64 samples + zeros', values: { length: 0, pad: 3 } },
        { label: '512 samples', values: { length: 3, pad: 0 } },
      ],
    },
    sections: [
      {
        title: 'What went into the 512 points?',
        paragraphs: [
          'Choose **64 samples + zeros**. Recording 64 samples at 8,000 per second takes 8 ms. The lab appends 448 zeros to make 512 entries. This trick, called **zero padding**, gives the FFT more frequencies to test against the same short recording.',
          'Switch to **512 samples**. All 512 entries now come from the input. The recording lasts 64 ms. Both FFTs check frequencies 15.625 Hz apart, yet only the longer recording shows two clear peaks.',
        ],
      },
      {
        title: 'Give the tones time to drift apart',
        paragraphs: [
          'The faster tone gains 40 cycles per second on the slower one. It takes 1 ÷ 40 seconds, or 25 ms, to gain a full turn. During 8 ms it gains only 0.32 turns. Over 64 ms it gains 2.56 turns. The two waves leave more distinct patterns in the longer recording.',
          'The **native spacing** is one divided by the record time in seconds. It falls from 125 Hz to 15.625 Hz here. Use it as a rough guide to resolving nearby signals. Their relative strength, starting phases, noise and the weighting of the samples also matter.',
        ],
      },
      {
        title: 'When padding helps',
        paragraphs: [
          'Keep 512 acquired samples and switch FFT length to 8×. The plot fills in the shape between the old points. That helps you read the peak locations more closely. The 64 ms of recorded evidence stays the same.',
        ],
        example: { label: 'Inspect the longer recording at 8×', values: { length: 3, pad: 3 } },
      },
    ],
    derivation: {
      title: 'Keep both spacings straight',
      paragraphs: [
        'Write $f_s$ for the sample rate, $N$ for the number of acquired samples, $T$ for the record time in seconds and $M$ for the FFT length after padding.',
      ],
      formula: String.raw`T=\frac{N}{f_s},\quad \Delta f_\text{native}=\frac{1}{T},\quad \Delta f_\text{FFT}=\frac{f_s}{M}`,
      after: [
        'For 512 samples at 8,000 per second, $T=0.064$ s. At 8× padding the FFT uses 4,096 points and the plotted spacing becomes about 1.95 Hz.',
      ],
    },
    check: {
      question: 'You have saved only the original 8 ms of data. What can you do with zero padding?',
      answers: [
        {
          text: 'Extend the time you observed the transmitters.',
          why: 'Zeros after the recording contain no measurements. To observe a longer interval you need more samples from the receiver.',
        },
        {
          text: 'Measure the same broad peak at more frequencies.',
          why: 'A longer FFT samples the same spectral shape on a finer grid.',
        },
        {
          text: 'Guarantee that every pair 40 Hz apart will separate.',
          why: 'Try 8× on 64 samples. The FFT grid is already finer than 40 Hz, yet this pair still overlaps.',
        },
      ],
      correct: 1,
    },
    challenge: {
      solution: { length: 3, pad: 3 },
      task: 'Stay below 70 ms of recording time. Get Native spacing below 20 Hz and FFT spacing below 2 Hz.',
      hint: 'Choose Samples first. You need more than 1 ÷ 20 seconds, or 50 ms. Then increase FFT length until the plotted spacing meets the target.',
      verify: (_, view) =>
        parseFloat(view.readings[5].value) < 70 &&
        parseFloat(view.readings[6].value) < 20 &&
        parseFloat(view.readings[7].value) < 2,
      success: '512 real samples take 64 ms. Padding to 4,096 points brings FFT spacing down to 1.953 Hz.',
    },
    sources: [
      {
        title: 'MathWorks · Amplitude Estimation and Zero Padding',
        url: 'https://www.mathworks.com/help/signal/ug/amplitude-estimation-and-zero-padding.html',
      },
    ],
  },
  {
    slug: 'spectral-leakage',
    lab: 'fourier',
    title: 'Spectral leakage',
    lead: 'Only one generator is running, yet the spectrum shows a skirt of weaker signals. Before hunting for another transmitter, change how the recorder treats the edges of the recording.',
    intro: [
      'The generator produces a single 1,030 Hz tone. The FFT sees 128 samples in 16 ms. The relative spectrum puts the strongest bin at 0 dB. A reading of −20 dB means one tenth of that peak voltage.',
    ],
    demo: {
      title: 'One tone between bins',
      setup: { tone: 1030, rate: 8000, amount: 0, length: 1, window: 0, pad: 0 },
      keys: ['tone', 'window'],
      charts: [3, 4],
      readings: [9, 7, 8],
      task: 'Compare 1,000 Hz with 1,030 Hz. Which fits a whole number of cycles into the record? At 1,030 Hz, try the Hann window and watch Distant peak.',
      compare: [
        { label: '1,000 Hz', values: { tone: 1000, window: 0 } },
        { label: '1,030 Hz', values: { tone: 1030, window: 0 } },
        { label: '1,030 Hz · Hann', values: { tone: 1030, window: 1 } },
      ],
    },
    sections: [
      {
        title: 'Imagine replaying the recording on a loop',
        paragraphs: [
          'At 1,000 Hz the recorder captures exactly 16 cycles. Play that recording end to end and the cosine continues smoothly. The tone lands on the sixteenth frequency step above zero. With equal weights the FFT puts the tone in a single line.',
          'At 1,030 Hz the recorder captures 16.48 cycles. The next sample should be near a trough. Replaying the first sample instead jumps back to the crest. A whole set of frequency bins is needed to represent that repeating shape. This spread is called **spectral leakage**.',
        ],
      },
      {
        title: 'Turn down the ends',
        paragraphs: [
          'A **window** sets the weight of each sample before the FFT. The rectangular window keeps every sample at full weight. The Hann window gives the middle samples the most weight and gently reduces both ends toward zero. Look at the violet curve to see where that happens.',
          'At 1,030 Hz the strongest distant line falls from about −19 dB to −47 dB when you choose Hann. **Distant peak** checks bins at least four native spacings from the input frequency. Here that means 250 Hz or more.',
        ],
      },
      {
        title: 'What could be hiding nearby?',
        paragraphs: [
          'A taper makes the central peak wider. That can hide a nearby tone even as the smaller distant ripples shrink. In Fourier Lab, choose Close pair, set Samples to 512 and compare Rectangular with Hann. Judge the dip between peaks as well as the distant ripples.',
        ],
      },
    ],
    derivation: {
      title: 'Read a voltage ratio on a decibel scale',
      paragraphs: [
        'At the same resistance, a voltage ratio of one tenth corresponds to a power ratio of one hundredth. Squaring the voltage doubles its logarithm. For bin amplitude $A$ and the largest bin amplitude $A_\\mathrm{max}$ the plot uses',
      ],
      formula: String.raw`L=20\log_{10}\left(\frac{A}{A_\mathrm{max}}\right)\,\text{dB}`,
      after: [
        'The graph stops at −120 dB. Values below that line include tiny rounding errors. The reference is the largest bin in this recording, so the scale cannot tell you the absolute power in milliwatts.',
      ],
    },
    check: {
      question:
        'Switching from Rectangular to Hann makes weak, distant lines fall. What should you check before using Hann to separate two nearby tones?',
      answers: [
        {
          text: 'Whether the receiver took more samples.',
          why: 'Both windows use exactly the same recording. Only the weight of each sample changed.',
        },
        {
          text: 'Whether the input frequency changed.',
          why: 'The generator is independent of the window. Compare the shape of the peak at the same frequency.',
        },
        {
          text: 'Whether the wider central peaks now overlap.',
          why: 'A taper can reduce distant leakage and still make two nearby peaks harder to distinguish.',
        },
      ],
      correct: 2,
    },
    challenge: {
      solution: { window: 3 },
      task: 'Keep Tone A at 1,030 Hz. Find a window that pushes Distant peak below −50 dB.',
      hint: 'Try each window at the same frequency. On this scale, a more negative number means a weaker line.',
      verify: (v, view) => v.tone === 1030 && parseFloat(view.readings[8].value) < -50,
      success:
        'Blackman brings the strongest distant line to about −58.5 dB in this recording. Check the width of its central peak before choosing it for another measurement.',
    },
    sources: [
      {
        title: 'NI · Understanding FFTs and Windowing',
        url: 'https://www.ni.com/en/shop/data-acquisition/measurement-fundamentals/analog-fundamentals/understanding-ffts-and-windowing.html',
      },
    ],
  },
]
