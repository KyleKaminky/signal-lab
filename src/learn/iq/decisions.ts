import type { Lesson } from '../types'

const digital = {
  title: 'Marc Lichtman, PySDR · Digital Modulation',
  url: 'https://www.pysdr.org/content/digital_modulation',
}
const errorRate = {
  title: 'MathWorks · comm.ErrorRate',
  url: 'https://www.mathworks.com/help/comm/ref/comm.errorrate-system-object.html',
}
const evm = {
  title: 'MathWorks · comm.EVM',
  url: 'https://www.mathworks.com/help/comm/ref/comm.evm-system-object.html',
}
const shaping = {
  title: 'Marc Lichtman, PySDR · Pulse Shaping',
  url: 'https://www.pysdr.org/content/pulse_shaping',
}

export const decisions: Lesson[] = [
  {
    slug: 'bits-into-symbols',
    lab: 'modulation',
    title: 'Bits into symbols',
    lead: 'The first three milliseconds of this transmission look flat. Has the sender gone quiet, or has it sent three pieces of information?',
    intro: [
      'A **bit** has two possible values, 0 and 1. Agree on a code with the receiver. For one millisecond, point left to send 0 or right to send 1. Each choice held for one time slot is a **symbol**.',
    ],
    demo: {
      title: 'Step through a message',
      setup: { format: 0, noise: 0 },
      keys: ['position'],
      charts: [1, 0],
      readings: [0, 1, 9, 3],
      task: 'Advance **Symbol** from 1 through 6. Watch the vertical marker in the time plot. Before crossing 3 ms, use the next I level to predict what **Sent bits** will say.',
      compare: [
        { label: 'First symbol', values: { position: 1 } },
        { label: 'Third symbol', values: { position: 3 } },
        { label: 'Sixth symbol', values: { position: 6 } },
      ],
    },
    sections: [
      {
        title: 'How many slots fit here?',
        paragraphs: [
          'The first six bits are 000111. The I trace stays at −1 for three milliseconds and at +1 for another three. Q stays at zero throughout. There is only one change in those six slots.',
          'The receiver needs a clock to count the slots. This lab gives it the exact start time and symbol duration. It averages eight samples in each millisecond, then chooses the closer of the two allowed positions. A negative average I gives 0. A positive one gives 1.',
          'A receiver that counted only changes would miss repeated bits. A receiver that counted every sample as a new bit would read eight copies of the message’s first bit in the first millisecond alone.',
        ],
      },
      {
        title: 'Two points for two phases',
        paragraphs: [
          'The green crosses form the **constellation**, a map of the allowed symbols. The yellow arrow shows the receiver’s measurement for the selected slot. With noise off, its tip lands on a cross.',
          'Left and right are 180° apart. This way of sending bits is called **binary phase-shift keying** (BPSK). The symbol rate is 1,000 symbols per second, or 1 kilobaud (kBd). One bit per symbol gives 1,000 bits per second.',
        ],
      },
    ],
    check: {
      question:
        'A BPSK transmitter holds I = +1 for 5 ms. Each slot still lasts 1 ms. What does the receiver read?',
      answers: [
        { text: 'One bit, 1', why: 'The level stays fixed across five separate decisions.' },
        {
          text: 'Five bits, 11111',
          why: 'The clock closes one slot every millisecond. Each average is positive.',
        },
        {
          text: 'Forty bits, all 1',
          why: 'Forty is the sample count. The receiver combines eight samples for each decision.',
        },
      ],
      correct: 1,
    },
    challenge: {
      solution: { position: 4 },
      task: 'Select the very first symbol that sends 1. Leave the marker at the center of that slot.',
      hint: 'Symbol 1 starts at 0 ms. Find the first full slot with positive I.',
      verify: (v, view) => v.position === 4 && view.readings[0].value === '1',
      success: 'The marker at 3.5 ms falls inside symbol 4, the first 1 after three zeros.',
    },
    sources: [digital],
  },
  {
    slug: 'four-ways',
    lab: 'modulation',
    title: 'Four ways to point',
    lead: 'Can you double the bit rate while keeping the receiver’s clock at one decision per millisecond?',
    intro: [
      'Give the transmitter four directions to choose from. Label them 00, 01, 11 and 10. A single choice can now carry two bits. This is **quadrature phase-shift keying** (QPSK).',
    ],
    demo: {
      title: 'Decode two signs at once',
      setup: { format: 1, noise: 0 },
      keys: ['position', 'format'],
      charts: [0, 1],
      readings: [0, 1, 2, 3],
      task: 'Select **Symbol** 2. Its arrow points up and left. Check **Sent bits**. Now predict the bits for symbol 3 from the time plot. Where orange covers cyan, click **Q** in the legend to uncover I. Click again to restore Q. Move the marker to check your prediction.',
      compare: [
        { label: 'QPSK · 2', values: { format: 1, position: 2 } },
        { label: 'QPSK · 3', values: { format: 1, position: 3 } },
        { label: 'BPSK · 3', values: { format: 0, position: 3 } },
      ],
    },
    sections: [
      {
        title: 'Which bit controls which direction?',
        paragraphs: [
          'Read the first bit horizontally. A 0 chooses negative I and a 1 chooses positive I. Read the second bit vertically. A 0 chooses negative Q and a 1 chooses positive Q.',
          'At symbol 2, left and up gives 01. At symbol 3, I changes sign while Q stays positive. That gives 11. The receiver can recover the two bits with two sign checks.',
          'Follow the crosses around the square. Each step along an edge changes just one bit. That arrangement is called **Gray coding**. A small error that moves a point across one axis damages just one of its two bits.',
        ],
      },
      {
        title: 'Keep the clock, regroup the bits',
        paragraphs: [
          'Compare **BPSK** with **QPSK** at symbol 3. BPSK reads one bit per slot. It reaches the third bit of 000111, a 0. QPSK groups the same stream into 00, 01, 11. Its third slot already carries bits five and six.',
          'Both formats send 1,000 symbols in a second. That gives QPSK a raw rate of 2 kb/s. This calculation leaves out any extra bits a real link might spend on timing or correcting errors.',
        ],
        example: { label: 'Third QPSK symbol', values: { format: 1, position: 3 } },
      },
    ],
    derivation: {
      title: 'Why the levels are about 0.707',
      paragraphs: [
        'The four arrows all have length one. Both coordinates have the same absolute value, $a$. Squaring the length gives $a^2+a^2=1$.',
      ],
      formula: 'a=\\frac{1}{\\sqrt{2}}\\approx0.707',
      after: ['Making both coordinates 1 would double the power compared with our BPSK signal.'],
    },
    python:
      'from math import sqrt\n\nbits = "00011110"\nfor k in range(0, len(bits), 2):\n    pair = bits[k:k+2]\n    i, q = [(2 * int(b) - 1) / sqrt(2) for b in pair]\n    print(pair, round(i, 3), round(q, 3))',
    check: {
      question: 'At 1,000 symbols per second, how long does QPSK need to carry 100 bits?',
      answers: [
        { text: '100 ms', why: 'That assumes one bit per symbol, as in BPSK.' },
        { text: '25 ms', why: 'Four choices encode two bits. Four bits would require sixteen choices.' },
        { text: '50 ms', why: 'Fifty pairs fill fifty slots. Each lasts one millisecond.' },
      ],
      correct: 2,
    },
    challenge: {
      solution: { position: 4 },
      task: 'Select the first QPSK symbol that points right and down.',
      hint: 'Look for positive I and negative Q. Each slot carries a pair of bits.',
      verify: (v, view) => v.format === 1 && v.position === 4 && view.readings[0].value === '10',
      success: 'The first four pairs are 00, 01, 11, 10. Pair 4 is the first to land in the lower right.',
    },
    sources: [digital],
  },
  {
    slug: 'counting-errors',
    lab: 'modulation',
    title: 'Counting bit errors',
    lead: 'A sender chooses 01. The receiver decides 00. How can we measure what went wrong, one bit at a time?',
    intro: [
      'Add random noise to the QPSK samples. The receiver knows the clock, gain and phase. It still has to decide which green cross the sender meant. Each cyan dot shows one measurement before that decision.',
    ],
    demo: {
      title: 'Catch the wrong decision',
      setup: { format: 1, level: 4, position: 12, noise: 1, seed: 74 },
      keys: ['level', 'position', 'seed'],
      charts: [0, 2],
      readings: [0, 1, 4, 6],
      task: 'Find the yellow arrow for **Symbol** 12. Which side of the horizontal axis did its tip reach? Raise **Symbol SNR** from 4 to 10 dB. Predict which way the error count will move.',
      compare: [
        { label: '4 dB · seed 74', values: { level: 4, position: 12, seed: 74 } },
        { label: '10 dB · seed 74', values: { level: 10, position: 12, seed: 74 } },
        { label: '4 dB · seed 75', values: { level: 4, position: 12, seed: 75 } },
      ],
    },
    sections: [
      {
        title: 'Count the mismatched digits',
        paragraphs: [
          'At 4 dB with seed 74, symbol 12 should be in the upper left. Noise pushes it below the horizontal axis. Its first bit stays 0 and its second bit changes from 1 to 0. The error counter goes up by one. A point crossing both axes would add two.',
          'The error plot accumulates these mistakes over 1,024 symbols. At two bits per symbol that gives 2,048 comparisons. The **bit error rate** (BER) is the fraction that disagree. The simulator can measure it because it kept the original bits.',
          'With these settings the receiver gets 107 bits wrong. Divide 107 by 2,048 and multiply by 100. The display rounds the result to 5.225%.',
        ],
      },
      {
        title: 'Compare another burst',
        paragraphs: [
          '**Symbol SNR** is the signal-to-noise ratio for a symbol. Increasing it reduces the added noise here. At 10 dB with seed 74 the count falls to four errors.',
          'Return to 4 dB and change **Seed** to 75. The lab generates a different message and noise record. You get 121 errors. Both trials used the same noise setting. Even a zero count over one burst leaves uncertainty about the next.',
        ],
        example: { label: 'Repeat at 4 dB', values: { seed: 75, level: 4, position: 12 } },
      },
    ],
    derivation: {
      title: 'What the SNR control holds fixed',
      paragraphs: [
        'The control uses the mean energy per symbol $E_s$ divided by the noise spectral density $N_0$, which measures noise power per unit bandwidth. Each QPSK symbol carries two bits, so the average energy per bit is half the symbol energy.',
      ],
      formula: '\\frac{E_b}{N_0}=\\frac{E_s}{2N_0}',
      after: [
        'In decibels, subtract about 3.01 dB to convert the QPSK setting to energy per bit over noise density.',
      ],
    },
    check: {
      question:
        'In 100 QPSK symbols, one pair changes from 00 to 11. Everything else is correct. What is the BER?',
      answers: [
        { text: '1%', why: 'Two changed bits out of 200 comparisons give 0.01.' },
        { text: '0.5%', why: 'That would mean one changed bit. Both digits in this pair changed.' },
        { text: '2%', why: 'There are 100 symbols, so the denominator for a bit count is 200.' },
      ],
      correct: 0,
    },
    challenge: {
      solution: { level: 11 },
      task: 'Find a signal-to-noise setting that leaves exactly one wrong bit in a burst.',
      hint: 'Use seed 74. Starting at 10 dB, go up one decibel at a time.',
      verify: (_, view) => view.readings[4].value === '1',
      success: 'One wrong bit out of 2,048 gives about 0.049% BER. Another seed may give a different count.',
    },
    sources: [errorRate, digital],
  },
  {
    slug: 'rotated-constellation',
    lab: 'modulation',
    title: 'A rotated constellation',
    lead: 'Four sharp points land exactly on four green crosses. Half the bits are wrong. How can both observations be true?',
    intro: [
      'Switch off noise and give the receiver an error in its phase reference. Every measured point turns by the same angle. The receiver keeps using the original map of bit labels.',
    ],
    demo: {
      title: 'Track one label through a turn',
      setup: { format: 1, noise: 0, rotation: 30 },
      keys: ['rotation', 'position'],
      charts: [0],
      readings: [0, 1, 6, 7],
      task: 'Start with **Symbol** 1. Move **Phase error** from 30° to 60°. Which bit changes? Then try 90° and compare **Sent bits** with **Decoded bits** before judging the pattern.',
      compare: [
        { label: 'Aligned', values: { rotation: 0, position: 1 } },
        { label: '30°', values: { rotation: 30, position: 1 } },
        { label: '60°', values: { rotation: 60, position: 1 } },
        { label: '90°', values: { rotation: 90, position: 1 } },
      ],
    },
    sections: [
      {
        title: 'Two ways to score a point',
        paragraphs: [
          'Bit error rate asks whether a point crosses a decision boundary. At 30° the arrow for 00 stays in the lower left. Every other point stays in its own quarter of the plot too. BER is zero.',
          '**Error vector magnitude** (EVM) measures how far the received points moved from their intended positions. The lab squares those distances, averages them and takes a square root. This is the **root mean square** (RMS) distance. It reports that distance as a percentage of the RMS length of the sent symbols.',
          'All four arrows have length one. A 30° turn moves each tip by about 0.518 units in a straight line. That explains the 51.76% EVM even with every bit correct.',
        ],
      },
      {
        title: 'When the shape looks right',
        paragraphs: [
          'At exactly 45°, two crosses are equally close and rounding can break the tie. At 60°, the first arrow has crossed into the lower right. At 90°, it lands exactly on the cross labeled 10. Every point has moved to a neighbor. Each pair loses one bit.',
          'The receiver could mistake this pattern for a perfectly aligned signal. A known symbol at the start of a message can resolve which way the map is turned. Here we leave that correction off and use the sent labels to score the result.',
        ],
        example: { label: 'Follow 01 through 90°', values: { rotation: 90, position: 2 } },
      },
    ],
    derivation: {
      title: 'From angle to EVM',
      paragraphs: [
        'Join the old and new tips of a unit arrow with a straight line. Split the triangle down the middle. Each half has opposite side $\\sin(|\\theta|/2)$ for a rotation of $\\theta$.',
      ],
      formula: '\\mathrm{EVM}=2\\sin(|\\theta|/2)\\times100\\%',
      after: ['At a half turn, the tips are two units apart. An EVM of 200% is possible.'],
    },
    python:
      'from cmath import rect\nfrom math import radians, sqrt\n\nsent = complex(-1, -1) / sqrt(2)  # bits 00\nfor angle in (0, 30, 60, 90, 180):\n    point = sent * rect(1, radians(angle))\n    bits = f"{int(point.real > 0)}{int(point.imag > 0)}"\n    distance = abs(point - sent)\n    print(angle, bits, f"{100 * distance:.2f}% EVM")',
    check: {
      question: 'What would a 180° phase error do to these noiseless QPSK bits?',
      answers: [
        {
          text: 'Nothing, because the crosses still line up',
          why: 'The unlabeled shape repeats, but each point now has the opposite label.',
        },
        {
          text: 'Flip one bit in every pair',
          why: 'A quarter turn changes one sign. A half turn changes both.',
        },
        {
          text: 'Flip both bits in every pair',
          why: 'Both I and Q change sign, so 00 becomes 11 and 01 becomes 10, and vice versa.',
        },
      ],
      correct: 2,
    },
    challenge: {
      solution: { rotation: -90 },
      task: 'Choose a clockwise rotation that puts every point on a cross while giving 50% BER.',
      hint: 'Clockwise angles are negative. Try turning each point to the next corner instead of the opposite one.',
      verify: (v, view) =>
        v.rotation < 0 && view.readings[6].value === '50.000%' && view.readings[7].value === '141.42%',
      success: 'At −90° the map looks aligned, but every label has shifted by one corner.',
    },
    sources: [evm, digital],
  },
  {
    slug: 'more-bits',
    lab: 'modulation',
    title: 'Packing more bits',
    lead: 'You have 1,000 symbol slots per second and 4,000 bits to send. Can you send them in one second without changing the clock?',
    intro: [
      'Four bits have sixteen possible patterns. Give each pattern a point on a four-by-four grid. The transmitter can choose different amplitudes on both I and Q. This is **quadrature amplitude modulation** with sixteen points, or **16-QAM**.',
    ],
    demo: {
      title: 'Trade spacing for bit rate',
      setup: { format: 2, level: 12, noise: 1 },
      keys: ['format', 'level'],
      charts: [0],
      readings: [3, 8, 6, 7],
      task: 'Keep **Symbol SNR** at 12 dB. Switch **Modulation** from 16-QAM to 64-QAM. What happens to **Closest spacing**? Predict whether the bit error rate and error vector magnitude will move together.',
      compare: [
        { label: 'QPSK', values: { format: 1, level: 12 } },
        { label: '16-QAM', values: { format: 2, level: 12 } },
        { label: '64-QAM', values: { format: 3, level: 12 } },
      ],
    },
    sections: [
      {
        title: 'The cost of more choices',
        paragraphs: [
          'In 16-QAM, two bits pick a column and two more pick a row. That gives four bits per symbol and 4 kb/s. With eight levels on each axis, 64-QAM needs three bits per coordinate. It carries six bits per symbol and reaches 6 kb/s.',
          'We keep average transmit power fixed. The nearest crosses are 0.632 units apart in the 16-point map but only 0.309 apart in the 64-point map. A small displacement can now carry a dot past a neighbor’s boundary.',
        ],
      },
      {
        title: 'Same error distance, different decisions',
        paragraphs: [
          'Imagine noise moves a point 0.20 units to the right with a neighbor on that side. Halfway to the neighbor is 0.316 units away in 16-QAM. The original point still wins. In 64-QAM the dividing line is about 0.154 units away. This time the neighbor wins.',
          'At 12 dB both bursts show 24.75% RMS EVM. Yet the measured BER rises from about 2.64% to 10.94%. Use the displayed axis numbers to judge spacing, since the plot can rescale to include the most distant dot.',
          'Increase **Symbol SNR** while keeping the 64-point map. The clouds shrink. A faster format becomes practical when the channel leaves enough room for those smaller decision regions.',
        ],
        example: { label: '64-QAM at 20 dB', values: { format: 3, level: 20 } },
      },
    ],
    derivation: {
      title: 'Where 0.632 comes from',
      paragraphs: [
        'Start with four equally likely levels, −3, −1, +1 and +3. Their mean square is 5 per coordinate. Two coordinates give average power 10. Divide all the coordinates by $\\sqrt{10}$ to make that power one. The original spacing of 2 scales by the same factor.',
      ],
      formula: 'd=\\frac{2}{\\sqrt{10}}\\approx 0.632',
    },
    check: {
      question:
        'A transmitter changes from 16-QAM to 64-QAM at the same symbol rate. By what factor does the raw bit rate rise?',
      answers: [
        {
          text: '4 times',
          why: 'There are four times as many points, but each added bit doubles the number of labels.',
        },
        { text: '1.5 times', why: 'Six bits replace four in the same slot. Six divided by four is 1.5.' },
        {
          text: '2 times',
          why: 'The number of rows doubles. That adds one bit per axis, giving six bits from four.',
        },
      ],
      correct: 1,
    },
    challenge: {
      solution: { format: 3, level: 20 },
      task: 'Send 6 kb/s with BER below 1% for this burst. Use at most 20 dB of Symbol SNR.',
      hint: 'Choose the grid with six bits per symbol, then compare 19 and 20 dB.',
      verify: (v, view) =>
        v.level <= 20 &&
        v.format === 3 &&
        Number(view.readings[4].value) < 0.01 * Number(view.readings[5].value),
      success: 'At 20 dB this burst has 48 bit errors in 6,144 bits. That is about 0.78%.',
    },
    sources: [digital, evm],
  },
  {
    slug: 'pulse-shaping',
    lab: 'modulation',
    title: 'Shaping each pulse',
    lead: 'The bits occupy one millisecond per pair. Why does the transmitted spectrum extend several kilohertz away from the center?',
    intro: [
      'Look for abrupt jumps in the time plot. A sharp edge needs a wide range of frequencies. We can change how each symbol rises and falls while keeping the same sequence of bits. This is **pulse shaping**.',
    ],
    demo: {
      title: 'Keep the bits and change the pulse',
      setup: { format: 1, noise: 0, pulse: 0, rolloff: 0.35 },
      keys: ['pulse', 'rolloff'],
      charts: [1, 3],
      readings: [3, 6, 10],
      task: 'Look between +1 and +2 kHz in the spectrum. Change **Pulse** from **Rectangle** to **RRC**. Does the power in that region rise or fall? Compare the edges of the two waveforms.',
      compare: [
        { label: 'Rectangle', values: { pulse: 0 } },
        { label: 'RRC · 0.35', values: { pulse: 1, rolloff: 0.35 } },
        { label: 'RRC · 0.80', values: { pulse: 1, rolloff: 0.8 } },
      ],
    },
    sections: [
      {
        title: 'Where the extra frequencies go',
        paragraphs: [
          'A rectangular pulse holds each symbol value for a full millisecond. Look for the dip near +1 kHz, then another hump of power beyond it. The humps outside the central peak are **sidelobes**. They can spill into a neighboring channel.',
          'A **root-raised-cosine** (RRC) pulse changes smoothly. Its **Roll-off** setting controls how much frequency space it uses to taper the spectrum toward zero. At 0.35 the ideal full width is 1.35 kHz, from −0.675 to +0.675 kHz. At 0.80 it widens to 1.80 kHz.',
          'The width reading is a design prediction. The plot measures a finite burst. Small traces of power extend beyond those ideal edges because the lab cuts off each pulse six symbol periods on either side of its center.',
        ],
      },
      {
        title: 'Overlapping pulses can still carry separate bits',
        paragraphs: [
          'Each shaped pulse reaches into neighboring slots. Reading a single transmitted sample as the symbol would mix contributions from several bits.',
          'The receiver knows the pulse and its timing. A **matched filter** combines samples using the same shape as weights. The lab also corrects for the overlap that remains after shortening the pulses. With noise off, check that BER stays at zero for both shapes.',
          'Lowering roll-off saves frequency space. The tradeoff is a longer tail in time, which makes the choice of where to cut the pulse more important.',
        ],
        example: { label: 'Narrow the transition', values: { pulse: 1, rolloff: 0.1 } },
      },
    ],
    derivation: {
      title: 'Width versus symbol rate',
      paragraphs: [
        'For an ideal RRC pulse, let $R_s$ be the symbol rate in symbols per second and $\\alpha$ the roll-off fraction. The total span $B$ between the negative and positive frequency edges is',
      ],
      formula: 'B=(1+\\alpha)R_s',
      after: [
        'This is a full span in hertz. Each edge lies $B/2$ away from zero. The QPSK bit rate is twice the symbol rate.',
      ],
    },
    check: {
      question:
        'At 1,000 symbols per second and roll-off 0.50, where is the positive edge of the ideal RRC spectrum?',
      answers: [
        { text: '+0.75 kHz', why: 'The total width is 1.50 kHz, split equally around zero.' },
        { text: '+1.50 kHz', why: 'That is the distance between the two edges.' },
        {
          text: '+0.50 kHz',
          why: 'That edge would correspond to zero roll-off. A roll-off of 0.50 adds another 250 Hz on each side.',
        },
      ],
      correct: 0,
    },
    challenge: {
      solution: { pulse: 1, rolloff: 0.25 },
      task: 'Keep the bit rate at 2 kb/s and place the ideal edges at ±0.625 kHz.',
      hint: 'Choose RRC. Double the positive edge to find the full width. The symbol rate is 1,000 per second.',
      verify: (v, view) =>
        v.pulse === 1 && Math.abs(v.rolloff - 0.25) < 1e-8 && view.readings[3].value === '2 kb/s',
      success: 'A roll-off of 0.25 gives a 1.25 kHz ideal span. The finite spectrum still has small tails.',
    },
    sources: [shaping],
  },
]
