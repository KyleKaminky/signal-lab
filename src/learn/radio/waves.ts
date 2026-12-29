import type { Lesson } from '../types'

const scope = {
  title: 'Tektronix · XYZs of Oscilloscopes, figures 8–10 (PDF)',
  url: 'https://download.tek.com/document/XYZs-of-Oscilloscopes_Primer_03W-8605-8.pdf#page=11',
}

export const waves: Lesson[] = [
  {
    slug: 'reading-a-wave',
    lab: 'signal',
    title: 'Reading a radio wave',
    lead: 'A radio technician sends a steady test tone through a receiver. You have five milliseconds of the output on screen. Can you work out the pitch without hearing the tone?',
    intro: [
      'The **signal** here is a voltage that changes over time. Start at zero on the left. Follow the line up, down and back to zero on its way up again. That’s one **cycle**. How many fit before the line ends at 5 milliseconds?',
    ],
    demo: {
      title: 'A receiver’s test tone',
      setup: { second: 0, shift: 0 },
      keys: ['frequency', 'amplitude'],
      charts: [0],
      readings: [0, 1, 2],
      task: 'Predict what will happen to the crests when you double Frequency from 800 to 1,600 Hz. Then change only Amplitude. Which control changes their spacing?',
      compare: [
        { label: '800 Hz', values: { frequency: 800, amplitude: 1.5 } },
        { label: '1,600 Hz', values: { frequency: 1600, amplitude: 1.5 } },
      ],
    },
    sections: [
      {
        title: 'Four cycles in five milliseconds',
        paragraphs: [
          'At 800 Hz, follow the line from the left edge, where it crosses zero going up. Stop the next time it crosses zero going up. You’ve followed one full cycle. Crossing zero on the way down would take you only halfway.',
          'The original trace fits four cycles into 5 milliseconds (ms). There are 1,000 ms in one second, so you could fit 200 such traces end to end. Four cycles per trace times 200 traces gives **800 cycles per second**.',
          'That rate is the **frequency**. Its unit is the hertz (Hz). For a pure tone played through a speaker, a higher frequency sounds higher in pitch. The radio signal arriving at the antenna can oscillate much faster than the audio tone you hear at the output.',
        ],
      },
      {
        title: 'Two ways to measure height',
        paragraphs: [
          'The smooth curve is a **sine wave**. In the original trace it climbs 1.5 volts (V) above zero. That distance is its **amplitude**. The trough sits at −1.5 V. The negative sign tells you the voltage has reversed direction relative to the measurement leads.',
          'From trough to crest, the full swing is 3 V. Engineers call that the **peak-to-peak voltage**. Set Amplitude to 0.5 V and check that the swing drops to 1 V while the crests stay put.',
        ],
        example: { label: 'Try a quieter tone', values: { amplitude: 0.5, frequency: 800 } },
      },
      {
        title: 'How long does one cycle take?',
        paragraphs: [
          'The time for one cycle is the **period**. Divide 5 ms by the four cycles you counted to get 1.25 ms per cycle. At twice the frequency each cycle takes half as long. The same two measurements work on a radio signal, even when its period is too short for a speaker to follow.',
        ],
      },
    ],
    derivation: {
      title: 'From a period to a frequency',
      paragraphs: [
        'Let $T$ stand for the period in seconds and $f$ for the frequency in hertz. Each cycle takes $T$ seconds, so $f$ cycles fill exactly one second.',
      ],
      formula: String.raw`f=\frac{1}{T}=\frac{1}{0.00125\,\text{s}}=800\,\text{Hz}`,
      after: [
        'Convert milliseconds to seconds before dividing. Using 1.25 directly would give cycles per millisecond.',
      ],
    },
    python:
      'cycles = 4\nseconds = 5 / 1000\nprint(cycles / seconds, "Hz")\nprint(1000 * seconds / cycles, "ms per cycle")',
    check: {
      question: 'A second screen shows four full cycles across 10 ms. What changed?',
      answers: [
        {
          text: 'The frequency stayed at 800 Hz.',
          why: 'The cycle count is the same, but the screen now covers twice as much time. Read the horizontal axis before comparing counts.',
        },
        {
          text: 'The frequency fell to 400 Hz.',
          why: 'Four cycles divided by 0.010 seconds gives 400 Hz. Each cycle now lasts 2.5 ms.',
        },
        {
          text: 'The amplitude fell by half.',
          why: 'The time axis gives no information about voltage. Check the vertical scale and the height of a crest.',
        },
      ],
      correct: 1,
    },
    challenge: {
      solution: { frequency: 600, amplitude: 0.8 },
      task: 'Fit exactly three cycles across the 5 ms screen, with a peak-to-peak swing of 1.6 V.',
      hint: 'A second holds 200 of these screens. The peak-to-peak swing is twice the crest height.',
      verify: (v) => v.frequency === 600 && Math.abs(v.amplitude - 0.8) < 1e-6,
      success: '600 Hz gives three cycles in 5 ms. The voltage swings from −0.8 V to +0.8 V.',
    },
    sources: [scope],
  },
  {
    slug: 'phase-and-timing',
    lab: 'signal',
    title: 'Phase and timing',
    lead: 'A generator sends the same tone to two outputs. On the screen, the orange trace reaches its crest first. How much earlier?',
    intro: [
      'A **scope**, short for oscilloscope, draws voltage against time. Here both tones repeat 1,000 times a second. Their crests are equally high. Watch where the orange trace crosses zero on its way up.',
    ],
    demo: {
      title: 'Which tone arrives first?',
      setup: { frequency: 1000, amplitude: 1, second: 1, shift: 90, span: 2 },
      keys: ['shift', 'frequency'],
      charts: [1],
      readings: [0, 3, 4],
      task: 'Set B phase to 0° so the lines coincide. Now try +90°. Does the orange crest move left or right? Switch to −90° and check the sign of B time lead.',
      compare: [
        { label: 'Aligned', values: { shift: 0 } },
        { label: 'Quarter cycle ahead', values: { shift: 90 } },
        { label: 'Quarter cycle behind', values: { shift: -90 } },
      ],
    },
    sections: [
      {
        title: 'Use one cycle as a ruler',
        paragraphs: [
          'Think of one trip around a clock face. A full turn covers 360 degrees (°). A quarter turn covers 90°. **Phase** tells you where you are in the repeating cycle using this same scale.',
          'Start Tone A at its rising zero crossing. A quarter cycle later it reaches the crest. At 180° it crosses zero going down. At 270° it reaches the trough. The next rising zero crossing brings you back to the start.',
        ],
      },
      {
        title: 'Read the gap in seconds',
        paragraphs: [
          'At 1,000 Hz one cycle takes 1 ms. With B phase at +90°, the orange line starts at a crest. The cyan line reaches that height 0.25 ms later. We say B **leads** A by 250 microseconds (µs). There are 1,000 µs in 1 ms.',
          'Keep +90° and double Frequency to 2,000 Hz. A cycle now takes 0.5 ms. The same quarter turn takes only 125 µs.',
        ],
        example: { label: 'Compare at 2,000 Hz', values: { frequency: 2000, shift: 90 } },
      },
      {
        title: 'A cable can hide whole cycles',
        paragraphs: [
          'At 1,000 Hz, a delay of 1 ms makes a steady tone look perfectly aligned again. So would a delay of 2 ms. A scope showing only that tone cannot tell you how many whole cycles passed. To measure the full travel time, you could mark the start with a short pulse and time its arrival.',
        ],
      },
    ],
    derivation: {
      title: 'Convert a phase lead to time',
      paragraphs: [
        'Divide the phase difference $\\phi$ in degrees by 360 to get a fraction of a turn. Multiply that fraction by the period $1/f$ to obtain the time lead $\\Delta t$ in seconds.',
      ],
      formula: String.raw`\Delta t=\frac{\phi}{360^\circ}\,\frac{1}{f}`,
      after: [
        'The lab reports the signed lead for the selected phase, from half a cycle behind to half a cycle ahead. Equal-frequency tones repeat, so adding a whole period gives the same picture.',
      ],
    },
    check: {
      question:
        'An orange crest sits half a cycle to the left of a cyan crest. Which statement can the picture support?',
      answers: [
        {
          text: 'The orange tone is twice as fast.',
          why: 'Compare successive orange crests with successive cyan crests. Equal spacing means equal frequency.',
        },
        {
          text: 'The orange signal must have taken a shorter path.',
          why: 'The picture shows a phase difference. A whole extra cycle of delay could be hidden in either path.',
        },
        {
          text: 'The two tones are 180° apart.',
          why: 'Half a cycle is 180°. A crest on one trace coincides with a trough on the other.',
        },
      ],
      correct: 2,
    },
    challenge: {
      solution: { frequency: 500, shift: -90 },
      task: 'Set Frequency to 500 Hz. Make B lag A by 500 µs.',
      hint: 'At 500 Hz the period is 2 ms. A lag appears as a negative time lead.',
      verify: (v) => v.frequency === 500 && v.shift === -90,
      success:
        'B is a quarter cycle behind. On the trace, the orange crest is 0.5 ms to the right of the cyan crest.',
    },
    sources: [scope],
  },
  {
    slug: 'when-waves-overlap',
    lab: 'signal',
    title: 'When waves overlap',
    lead: 'A signal reaches an antenna along two paths. One copy travels straight to the antenna. Another reflects off a wall. Why might the receiver go quiet when both copies are strong?',
    intro: [
      'The two voltages add at every instant. This rule is called **superposition**. To make the timing easy to read, we slow both waves down to 1,000 Hz and keep their phase difference at a quarter cycle.',
    ],
    demo: {
      title: 'A direct path and an echo',
      setup: { frequency: 1000, amplitude: 1, second: 1, shift: -90, span: 3 },
      keys: ['shift', 'second'],
      charts: [1, 2],
      readings: [3, 5],
      task: 'Predict the sum when B phase reaches −180°. Watch the green line as you move there. Then reduce B amplitude to 0.6 V and explain what survives.',
      compare: [
        { label: 'Aligned', values: { shift: 0, second: 1 } },
        { label: 'Half-cycle delay', values: { shift: -180, second: 1 } },
      ],
    },
    sections: [
      {
        title: 'Add one instant at a time',
        paragraphs: [
          'Choose **Aligned**. At 0.25 ms, each input is at +1 V, so the combined voltage is +2 V. Half a cycle later both inputs are at −1 V and the sum is −2 V. Their peaks reinforce each other. This is **constructive interference**.',
          'Now choose **Half-cycle delay**. At 0.25 ms the direct path contributes +1 V and the echo contributes −1 V. Their sum is zero. Every other pair of values also has opposite signs and equal magnitudes. This is complete **destructive interference**.',
        ],
      },
      {
        title: 'A weaker echo leaves a trace',
        paragraphs: [
          'Suppose the reflection loses some strength. Its trough now reaches only −0.6 V. At the direct path’s crest you get 1 − 0.6 = 0.4 V. Because both tones have the same frequency and opposite signs throughout, the remaining wave follows A at 40% of its original amplitude.',
          'At the starting quarter-cycle delay, the two crests happen at different times. The largest sum is about 1.41 V. Adding the two peak readings would give 2 V, a value the combined trace never reaches in this case.',
        ],
        example: { label: 'Restore the quarter-cycle delay', values: { shift: -90, second: 1 } },
      },
      {
        title: 'What changes when you move?',
        paragraphs: [
          'A radio wave at 100 million cycles per second travels about 3 metres per cycle. Move the antenna across a room and the path lengths can change by a large fraction of a cycle. That changes the phase difference and the received level. This lab shows one tone at one location. A real message can contain many frequencies, each with a different phase shift from the same delay.',
        ],
      },
    ],
    derivation: {
      title: 'Peak voltage for any phase difference',
      paragraphs: [
        'For two equal-frequency tones with peak voltages $A$ and $B$, the phase difference $\\phi$ sets the peak of their sum.',
      ],
      formula: String.raw`V_{\text{peak}}=\sqrt{A^2+B^2+2AB\cos\phi}`,
      after: [
        'At a quarter turn the cosine is zero. Two 1 V peaks then give $\\sqrt{2}$ V. The scope estimates the peak from the points it actually observes.',
      ],
    },
    check: {
      question:
        'Both incoming waves disappear from the combined trace at one point in the room. What can you conclude?',
      answers: [
        {
          text: 'The voltages cancel at that position.',
          why: 'The measurement is local. A change in path length elsewhere can restore the signal.',
        },
        {
          text: 'The transmitter stopped.',
          why: 'The two input traces can remain strong while their sum is zero.',
        },
        {
          text: 'The reflection absorbed all the transmitted energy.',
          why: 'Opposite voltages can produce a zero at one location while energy reaches other locations.',
        },
      ],
      correct: 0,
    },
    challenge: {
      solution: { second: 0.7, shift: 180 },
      task: 'Set B amplitude to 0.7 V. Find the smallest possible Sum peak. Aim for 0.300 V.',
      hint: 'Line up the deepest trough of the echo with the highest crest of A. Either sign of a half turn works.',
      verify: (v, view) =>
        Math.abs(v.second - 0.7) < 1e-6 &&
        Math.abs(v.shift) === 180 &&
        parseFloat(view.readings[5].value) === 0.3,
      success:
        'The echo cancels 0.7 V of the direct path’s 1 V peak. Complete cancellation would require matching their amplitudes too.',
    },
    sources: [
      {
        title: 'OpenStax · Superposition and interference',
        url: 'https://openstax.org/books/university-physics-volume-1/pages/16-5-interference-of-waves',
      },
    ],
  },
  {
    slug: 'power-and-decibels',
    lab: 'signal',
    title: 'Power and decibels',
    lead: 'A meter reads 10 milliwatts. You double the voltage across the same resistor. Will the meter read 20 milliwatts?',
    intro: [
      'A **resistor** turns electrical energy into heat. **Power** measures how quickly that happens. A milliwatt (mW) is one thousandth of a watt. The lab starts with a single sine wave across a 50 ohm (Ω) resistor.',
    ],
    demo: {
      title: 'The power behind a voltage',
      setup: { frequency: 1000, amplitude: 1, second: 0, span: 2, shift: 0 },
      keys: ['amplitude', 'resistance'],
      charts: [0, 3],
      readings: [6, 7, 8],
      task: 'Look at the power when voltage reaches its negative trough. Now raise Amplitude from 1 V to 2 V. Read the yellow line against the new vertical scale and check Mean power.',
      compare: [
        { label: '1 V peak', values: { amplitude: 1, resistance: 50 } },
        { label: '2 V peak', values: { amplitude: 2, resistance: 50 } },
      ],
    },
    sections: [
      {
        title: 'Both halves heat the resistor',
        paragraphs: [
          'At each instant, power equals the voltage squared divided by the resistance. At +1 V the power is 1 ÷ 50 watts, or 20 mW. At −1 V you get exactly the same result, since a negative number times itself is positive. That gives two power peaks for each voltage cycle.',
          'The yellow line marks the average across the trace. The meter adjusts its vertical scale to fit the peaks. For a sine wave over whole cycles that average is half the peak power. Double the voltage and its square grows fourfold, so 10 mW becomes **40 mW**.',
        ],
      },
      {
        title: 'Read a change in decibels',
        paragraphs: [
          'A **decibel** (dB) expresses a power ratio on a scale that turns multiplication into addition. A tenfold increase is +10 dB. Doubling power adds about 3 dB. Halving it subtracts about 3 dB.',
          'A reading in **dBm** compares power with 1 mW. The original 10 mW is 10 dBm. The 40 mW reading is about 16 dBm, a rise of about 6 dB. The m in dBm fixes the reference, so you can tell the actual power from a single reading.',
        ],
      },
      {
        title: 'A voltage reading still needs a load',
        paragraphs: [
          'Set the voltage back to 1 V peak and raise Resistance to 100 Ω. You get 5 mW because the same voltage drives less current through a larger resistance. This calculation assumes an ideal source that maintains the voltage you set.',
        ],
        example: { label: 'Try the 100 Ω load', values: { amplitude: 1, resistance: 100 } },
      },
    ],
    derivation: {
      title: 'Why a 1 V peak reads 0.707 V RMS',
      paragraphs: [
        'The **root mean square** (RMS) voltage tells you which constant voltage would deliver the same average power. Square each voltage, take the mean, then take the square root. A sine with peak $A$ over whole cycles gives $V_{\\text{RMS}}=A/\\sqrt{2}$.',
      ],
      formula: String.raw`P=\frac{V_{\text{RMS}}^2}{R},\qquad L_{\text{dBm}}=10\log_{10}\!\left(\frac{P}{1\,\text{mW}}\right)`,
      after: [
        'Here $R$ is resistance, $P$ is average power, and $L$ is its level. The base-ten logarithm counts powers of ten. For example, 100 is ten squared, so 100 mW corresponds to 20 dBm.',
      ],
    },
    python:
      'from math import log10\npeak_v, ohms = 2, 50\nmw = 1000 * peak_v**2 / (2 * ohms)\nprint(mw, "mW")\nprint(10 * log10(mw), "dBm")',
    check: {
      question: 'A receiver reports 0 dBm. How much power is present?',
      answers: [
        {
          text: 'Zero watts',
          why: '0 dB describes a ratio of one. A zero-watt input would have no finite decibel level.',
        },
        {
          text: '1 milliwatt',
          why: 'The input power equals the reference power. Dividing 1 mW by 1 mW gives a ratio of one.',
        },
        {
          text: '1 watt',
          why: '1 W is 1,000 mW, three tenfold steps above the reference. That works out to 30 dBm.',
        },
      ],
      correct: 1,
    },
    challenge: {
      solution: { amplitude: 2, resistance: 200 },
      task: 'Deliver 10 mW again, this time with Amplitude fixed at 2 V. Choose the required resistance.',
      hint: 'Doubling peak voltage quadruples the numerator in the power calculation. How can the denominator compensate?',
      verify: (v, view) => v.amplitude === 2 && parseFloat(view.readings[7].value) === 10,
      success:
        'At 200 Ω the fourfold resistance offsets the fourfold increase in squared voltage. The meter reads 10 dBm again.',
    },
    sources: [
      {
        title: 'Analog Devices · What is dBm?',
        url: 'https://ez.analog.com/other-products/a/documents/DO20093/what-is-dbm',
      },
      scope,
    ],
  },
]
