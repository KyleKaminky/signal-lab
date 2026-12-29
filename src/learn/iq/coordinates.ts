import type { Lesson } from '../types'

const sampling = {
  title: 'Marc Lichtman, PySDR · IQ Sampling',
  url: 'https://www.pysdr.org/content/sampling',
}

export const coordinates: Lesson[] = [
  {
    slug: 'one-sample',
    lab: 'iq',
    title: 'One sample, two numbers',
    lead: 'A receiver reports 0.866 and 0.500 for the same instant. What would you draw to show both readings?',
    intro: [
      'Start at the center. Move 0.866 units right along the horizontal axis, then 0.500 up. The green arrow joins the center to your destination. Its tip is one **IQ sample**.',
    ],
    demo: {
      title: 'Read the tip of the arrow',
      setup: { tone: 0, cursor: 0, phase: 30 },
      keys: ['phase', 'amplitude'],
      charts: [0],
      readings: [0, 1, 2, 3],
      task: 'Before moving **Start angle** from 30° to −30°, predict which reading will change sign. Then try 90°. Which coordinate now carries the entire length?',
      compare: [
        { label: '30°', values: { phase: 30, amplitude: 1 } },
        { label: '−30°', values: { phase: -30, amplitude: 1 } },
        { label: '90°', values: { phase: 90, amplitude: 1 } },
      ],
    },
    sections: [
      {
        title: 'Why two measurements?',
        paragraphs: [
          'Picture a radio tuned to a steady tone. The radio has a local copy of the tone to compare against. **I** measures how much of the incoming wave lines up with this copy. **Q** measures the part that lines up with a second copy shifted by a quarter turn.',
          'The names are **in-phase** and **quadrature**. The two reference waves are 90° apart, like the axes in the plot. A single I reading of 0.866 leaves two possibilities on the unit circle. The sign of Q tells you which half to use.',
        ],
      },
      {
        title: 'Distance and direction',
        paragraphs: [
          'Return to 30°. Double **Amplitude**. The plot rescales, so use the gray circle to mark one unit of length. Now the tip sits at about (1.732, 1.000). Both coordinates doubled. The length doubled too, while the direction stayed at 30°.',
          'You can describe that sample with its coordinates, or with its length and angle. The angle is the signal’s **phase** relative to the receiver. We measure it from the positive I axis, counting counterclockwise turns as positive.',
        ],
        example: { label: 'Double the length', values: { phase: 30, amplitude: 2 } },
      },
    ],
    derivation: {
      title: 'What the letter j means',
      paragraphs: [
        'Engineers write the pair as one complex number $z=I+jQ$. The symbol $j$ satisfies $j^2=-1$. On this plot, multiplying by $j$ turns an arrow 90° counterclockwise.',
        'For length $A$ and angle $\\theta$, the horizontal and vertical sides of the triangle give the coordinates.',
      ],
      formula: 'I=A\\cos\\theta,\\qquad Q=A\\sin\\theta',
      after: ['The Pythagorean theorem gives the length back as $\\sqrt{I^2+Q^2}$.'],
    },
    check: {
      question: 'Two unit arrows have I = 0. One points up, the other down. What distinguishes them?',
      answers: [
        { text: 'The length', why: 'Both tips are one unit from the center.' },
        { text: 'The sign of Q', why: 'Up gives Q = +1 and down gives Q = −1.' },
        {
          text: 'The sign of I',
          why: 'Both tips lie on the vertical axis, so both horizontal coordinates are zero.',
        },
      ],
      correct: 1,
    },
    challenge: {
      solution: { phase: -90, amplitude: 1.5 },
      task: 'Place the tip at I = 0 and Q = −1.500.',
      hint: 'Point straight down first. Then change the length.',
      verify: (_, view) => view.readings[0].value === '0.000' && view.readings[1].value === '-1.500',
      success: 'At −90° all of the length appears in Q, with a minus sign.',
    },
    sources: [sampling],
  },
  {
    slug: 'rotating-arrow',
    lab: 'iq',
    title: 'A rotating arrow',
    lead: 'An arrow can keep the same length while its horizontal reading swings from +1 to −1. Trace one turn to see where a sine wave comes from.',
    intro: [
      'The two plots show the same signal. The first shows one instant. The second lays out the coordinates in time, with a marker at the sample you selected.',
    ],
    demo: {
      title: 'Follow one cycle',
      setup: { tone: 1, cursor: 0 },
      keys: ['cursor', 'tone'],
      charts: [0, 1],
      readings: [0, 1, 2, 4],
      task: 'Move **Sample** from 0 to 32. Which trace reaches its peak? Predict where the arrow will point at sample 64, then check the two plots together.',
      compare: [
        { label: 'Start', values: { cursor: 0, tone: 1 } },
        { label: 'Quarter turn', values: { cursor: 32, tone: 1 } },
        { label: 'Half turn', values: { cursor: 64, tone: 1 } },
      ],
    },
    sections: [
      {
        title: 'Read the circle as a clock',
        paragraphs: [
          'We take 128 samples per second. Sample 0 is the starting instant. By sample 32, 32 intervals have passed. That takes 32 ÷ 128 = 0.25 seconds, or 250 ms.',
          'At 1 Hz the arrow makes one turn per second. After 250 ms it points up. I has dropped to zero and Q has climbed to +1. At sample 64, I is −1 and Q returns to zero.',
          'If you graph only the horizontal coordinate, you get a cosine wave. The vertical coordinate draws a sine wave. Both come from the same rotating arrow, often called a **phasor**.',
        ],
      },
      {
        title: 'Speed up the rotation',
        paragraphs: [
          'Leave **Sample** at 32. Set **Input frequency** to 4 Hz. Count four peaks in Q across the second. The tip has already completed one full turn when the marker reaches 250 ms.',
          'Compare the four-turn signal with the one-turn signal at sample 128. The two arrows finish at exactly the same spot. One frozen sample tells you the phase there. You need a record of the motion to measure the frequency.',
        ],
        example: { label: 'Four turns per second', values: { cursor: 32, tone: 4 } },
      },
    ],
    derivation: {
      title: 'Predict a sample angle',
      paragraphs: [
        'Let $n$ count the intervals since the start and let $f$ be the frequency in hertz. At 128 samples per second the elapsed time is $n/128$ seconds. Multiply the resulting number of turns by 360° to get the angle from the start.',
      ],
      formula: '\\Delta\\theta=360^\\circ\\,f\\,\\frac{n}{128}',
      after: ['At 4 Hz and sample 32, this gives 360°, the same direction as 0°.'],
    },
    python:
      'from math import cos, sin, tau\n\nfrequency = 1  # Hz\nfor n in (0, 32, 64, 96, 128):\n    angle = tau * frequency * n / 128\n    print(f"{n:3}  I = {cos(angle): .3f}  Q = {sin(angle): .3f}")',
    check: {
      question: 'At 4 Hz, how many sample intervals make a complete turn?',
      answers: [
        { text: '32', why: 'Four equal cycles fit into 128 intervals, so each takes 32.' },
        { text: '4', why: 'Four is the number of turns per second. Each turn lasts a quarter second.' },
        { text: '128', why: 'That is a full second. Four turns pass in that time.' },
      ],
      correct: 0,
    },
    challenge: {
      solution: { tone: 2, cursor: 16 },
      task: 'Choose a positive frequency that puts the tip straight up for the first time at sample 16. Leave the marker there.',
      hint: 'The first trip from right to up is one quarter of a turn. How long would all four quarters take?',
      verify: (v) => v.cursor === 16 && v.tone === 2,
      success: 'A 64-interval turn takes half a second. That gives 2 Hz.',
    },
    sources: [sampling],
  },
  {
    slug: 'negative-frequency',
    lab: 'iq',
    title: 'Negative frequency',
    lead: 'If two tones draw exactly the same cosine wave, how could a receiver put one on the left of the spectrum and one on the right?',
    intro: [
      'Set the two tones side by side in your mind. Both arrows start pointing right. One turns counterclockwise and the other turns clockwise. Their horizontal positions match at every instant.',
    ],
    demo: {
      title: 'Find the missing direction',
      setup: { tone: 3, cursor: 0, projection: 0 },
      keys: ['tone', 'projection'],
      charts: [1, 2],
      readings: [6, 7],
      task: 'Switch **Input frequency** between +3 and −3 Hz. Watch which way Q moves just after sample 0. Then select **I alone** under **Spectrum input** and repeat. Can you still identify the sign from the spectrum?',
      compare: [
        { label: 'IQ · +3 Hz', values: { tone: 3 } },
        { label: 'IQ · −3 Hz', values: { tone: -3 } },
        { label: 'I · +3 Hz', values: { tone: 3, projection: 1 } },
        { label: 'I · −3 Hz', values: { tone: -3, projection: 1 } },
      ],
    },
    sections: [
      {
        title: 'The first few samples settle it',
        paragraphs: [
          'For +3 Hz, Q starts at zero and rises. At −3 Hz it falls. The sign of frequency tells you which way the arrow turns. Both arrows complete three turns in one second. Time moves forward in each case.',
          'With both coordinates available, the spectrum finds one rotating tone of magnitude 1. The line falls at the signed frequency you set. Changing **Spectrum input** only changes what goes into this calculation. The time plot keeps both traces visible.',
        ],
      },
      {
        title: 'Why a second line appears',
        paragraphs: [
          'Take two arrows, each half a unit long. Start them together and turn them at the same speed in opposite directions. Their vertical parts always cancel. Their horizontal parts add up to the original cosine.',
          'That pair is exactly what the spectrum of **I alone** shows. Read the heights at −3 and +3 Hz. Each is 0.5. Fourier Lab combined this pair into a single line of height 1 in its one-sided amplitude plot. Here you see both directions separately. A power display would square each height.',
          'Try 0 Hz with I alone. Both contributions now fall at the same frequency and add into one line of height 1.',
        ],
        example: { label: 'See both half-height lines', values: { projection: 1, tone: 3 } },
      },
    ],
    derivation: {
      title: 'Two arrows make a cosine',
      paragraphs: [
        'Write a unit arrow at angle $\\theta$ as $e^{j\\theta}=\\cos\\theta+j\\sin\\theta$. Reversing the angle changes only the sign of the sine. Averaging the two directions gives',
      ],
      formula: '\\frac{e^{j\\theta}+e^{-j\\theta}}{2}=\\cos\\theta',
      after: ['The two factors of one half give the two line heights for a nonzero tone in this example.'],
    },
    check: {
      question:
        'A real cosine has equal lines at −5 and +5 Hz. How many separate transmitters does this prove are present?',
      answers: [
        {
          text: 'Two, one for each line',
          why: 'One cosine from a single source already has this pair of lines.',
        },
        { text: 'Exactly one', why: 'Multiple contributions can also add to the same cosine.' },
        {
          text: 'The line pair cannot tell us',
          why: 'It describes the measured waveform. Several physical arrangements could produce that waveform.',
        },
      ],
      correct: 2,
    },
    challenge: {
      solution: { tone: -3 },
      task: 'Produce a single line at −3 Hz, with no partner at +3 Hz.',
      hint: 'Keep the coordinate that distinguishes clockwise from counterclockwise.',
      verify: (_, view) => view.readings[6].value === '-3 Hz',
      success: 'Keeping Q preserves the direction of the three clockwise turns.',
    },
    sources: [sampling],
  },
  {
    slug: 'tuning-receiver',
    lab: 'iq',
    title: 'Tuning a receiver',
    lead: 'A 6 Hz tone arrives at a receiver tuned to 4 Hz. Why does the receiver see only two turns per second?',
    intro: [
      'Imagine following the incoming arrow with a rotating ruler. Each time the arrow gains a full turn on your ruler, you count one cycle. In a receiver the ruler is a locally generated reference wave.',
    ],
    demo: {
      title: 'Match the incoming rotation',
      setup: { tone: 6, tune: 4, phase: 30, cursor: 0 },
      keys: ['tune', 'cursor', 'reference'],
      charts: [0, 3],
      readings: [3, 4, 5],
      task: 'Raise **Tuning** to 6 Hz. Predict what the green arrow will do as you move **Sample**. Try 7 Hz next. Where does the green line land relative to zero?',
      compare: [
        { label: 'Tune below', values: { tune: 4 } },
        { label: 'Match', values: { tune: 6 } },
        { label: 'Tune above', values: { tune: 7 } },
      ],
    },
    sections: [
      {
        title: 'Read a frequency difference',
        paragraphs: [
          'The violet line marks the incoming 6 Hz tone. The green line marks the output. At a tuning of 4 Hz the difference is 6 − 4 = +2 Hz. At 7 Hz the reference runs ahead, so the output turns clockwise at −1 Hz.',
          'A receiver performs this shift with a **mixer**. Here it rotates every incoming IQ sample backward by the angle the reference has reached. The same operation moves every input frequency by the same amount.',
          'Real receivers do this at much higher frequencies. Tune to 100 MHz and a tone at 100.001 MHz appears at +1 kHz. We call the region around the new zero frequency **baseband**.',
        ],
      },
      {
        title: 'Zero hertz can hold a signal',
        paragraphs: [
          'Match the frequencies again and set **Reference angle** to 0°. The arrow holds still at 30°. That is a constant signal, also called **DC**. Its length is still one.',
          'The source started 30° ahead of the reference. Matching their speeds prevents any further drift. To line up their directions as well, start the reference 30° ahead of its old position.',
        ],
        example: { label: 'Stationary at 30°', values: { tune: 6, reference: 0 } },
      },
    ],
    derivation: {
      title: 'Separate the two adjustments',
      paragraphs: [
        'Let $f$ and $r$ be the input and tuning frequencies in hertz. The input starts at 30° and the reference at $\\phi$. After $t$ seconds, subtract the two angles.',
      ],
      formula: '\\theta_{\\rm out}=30^\\circ-\\phi+360^\\circ(f-r)t',
      after: [
        'Changing the reference angle adds a fixed correction. Changing the tuning changes how fast the angle drifts.',
      ],
    },
    python:
      'from cmath import rect, phase\nfrom math import radians, degrees, tau\n\n# At 7 Hz the reference overtakes the 6 Hz tone.\nfor n in (0, 16, 32):\n    t = n / 128\n    tone = rect(1, tau * 6 * t + radians(30))\n    reference = rect(1, tau * 7 * t)\n    output = tone * reference.conjugate()\n    print(n, round(degrees(phase(output)), 1))',
    check: {
      question:
        'The output points up now, then slowly drifts clockwise. What should you adjust first to stop the drift?',
      answers: [
        {
          text: 'Increase Tuning',
          why: 'The reference is already overtaking the input. A higher setting increases the drift.',
        },
        {
          text: 'Decrease Tuning',
          why: 'Clockwise means a negative difference. Slowing the reference brings that difference toward zero.',
        },
        {
          text: 'Change Reference angle',
          why: 'That moves the starting direction. The frequency difference keeps accumulating afterward.',
        },
      ],
      correct: 1,
    },
    challenge: {
      solution: { tune: 6, reference: 30 },
      task: 'Keep the output on the positive I axis for the whole second. The output must stay at 0 Hz and 0°.',
      hint: 'Match the two speeds first. Then remove the remaining angle.',
      verify: (_, view) => view.readings[5].value === '0 Hz' && view.readings[3].value === '0°',
      success: 'The reference now follows both the speed and the starting angle of the input.',
    },
    sources: [sampling],
  },
]
