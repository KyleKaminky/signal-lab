# How to write a Signal Lab lesson

The reader can use a graph and do basic arithmetic. They may never have seen an oscilloscope, a negative voltage, a logarithm or a complex number. Give them a specific decision to make and enough evidence to make it. A person working through the first lesson should be able to point at a cycle on a new trace and measure how often it repeats.

## The reference packet

Give the writer the relevant sections below, the lab implementation, one previous lesson, a worked numerical example and its test. A whole textbook can obscure the specific question the learner needs to answer.

| When to use it | Resource | How it changes the lesson |
| --- | --- | --- |
| Before outlining | [Google Technical Writing One, Audience](https://developers.google.com/tech-writing/one/audience) | List what the learner already knows and the missing steps. A reader who can count peaks may still confuse the number of peaks with the number of gaps. |
| When sequencing the experiment | [Diátaxis, Tutorials](https://diataxis.fr/tutorials/) | Get a visible result early. Guide one small action at a time. Give the learner something to notice before introducing the derivation. |
| When editing a paragraph | [Google Technical Writing One](https://developers.google.com/tech-writing/one) | Choose a consistent term, use an active verb, cut unneeded words and keep a paragraph focused on one problem. Match capitalization to the actual controls. |
| When writing the quiz | [The Carpentries, Building Skill With Practice](https://carpentries.github.io/instructor-training/instructor/02-practice-learning.html) | Give each wrong answer a distinct cause. Use the response to guide the learner to the missing observation. |
| When delegating to a language model | [OpenAI, Prompt engineering](https://developers.openai.com/api/docs/guides/prompt-engineering) | Separate durable instructions from lesson-specific context. Supply a few varied examples and test the output against a fixed set of tasks after revisions. |

These are writing and teaching references. Verify RF claims against a technical source and the implemented signal model. Start with the sources in each lesson and the repository’s [signal](signals.md), [analysis](analysis.md) and [engine](engine.md) notes. Open a cited page and check the passage that supports the claim. Keep an external reference separate from the measured result for one particular seed.

## What the reader brings

| Path | Starting knowledge | Last task |
| --- | --- | --- |
| Radio signals | Read a pair of axes, count and divide. Explain units as they appear. | Choose a taper for weak features in the presence of a strong tone. |
| IQ and digital modulation | Cycles, phase, decibels, sampling and a one-sided spectrum. | Compare the spectral width and shape of pulses at fixed symbol rate. |
| Interference and cancellation | IQ coordinates, symbol decisions, bit errors and signal power. | Set gain to avoid clipping while retaining useful converter range. |

Use the first sentence or the plot to restore a prerequisite that readers may have forgotten. An optional derivation should never contain the only definition needed to finish the challenge.

## A brief for a human or a model

Copy this block, replace the brackets and include the referenced files or excerpts. Keep the instructions in [the local writing guide](../src/learn/AGENTS.md) available during editing.

~~~text
Write one beginner lesson for Signal Lab in [path], immediately after
[previous lesson]. The learner already knows [terms]. Afterward they
should be able to [specific action] on an unfamiliar trace.

Read [lab model], [test], [technical source and section] and [adjacent
lesson]. Run the model at [initial values and seed]. Record privately
which controls are available, the axes, the units, the initial readings
and one changed result. Verify a limiting case independently with
arithmetic or a short calculation. Flag disagreements before drafting.

Open with a question that the visible signal can answer. Ask the reader
to predict the effect of changing one named control. Give them a way to
return to the starting state. Describe exactly what to look for and why
it changed. Teach a second case that rules out a tempting wrong answer.
Define terms where the need for them arises. Keep detailed algebra in
the optional section. Vary the structure to suit the measurement.

Write a quick check whose incorrect choices diagnose different mistakes.
Give feedback that identifies the missed evidence. End with a new target,
a hint and a verified example solution. Use only controls the learner
can reach. Test both failure at startup and success with the example.
Include a direct technical reference. Identify limits on the result.

Use the Lesson type in src/learn/types.ts. Do not invent measurements,
quotes, teaching anecdotes, sources or controls. Deliver the lesson,
reproducible tests and any remaining uncertainty. Review the rendered
page at desktop and phone widths before calling it ready.
~~~

## What an edit should accomplish

**Show where to start counting.** “Observe how frequency affects a sinusoid” leaves a beginner without a starting point. In the opening trace, four visible crests have only three gaps between them. Ask the reader to start at zero, follow the voltage up, down and back to the next rising zero. The four intervals fill 5 ms, including the one that ends on the right edge. Doubling Frequency to 1,600 Hz gives eight intervals. A change in Amplitude leaves their duration alone.

**State what is held fixed.** In the bit error lesson, set the noise level and keep Seed at 74 while making a comparison. A different seed changes both the message and the noise. A lower error count in one burst cannot establish how often the next burst will fail.

**Connect two instruments.** A cosine of amplitude 1 gives a single unit-height peak in the Fourier Lab example. Selecting I alone in the signed IQ spectrum gives two half-height lines. Explain which pair the one-sided instrument combines. Otherwise a learner can reasonably conclude that half the voltage went missing.

**Respect the boundary of a claim.** A simulation can compare a reconstructed waveform with an isolated interferer. A real receiver typically sees a mixture. Say which comparison the plotted depth uses. Ask the reader to check the decoded bits as well.

## Review before merging

1. Cover the answer. Can you predict a visible difference between two settings before trying them? Can you tell whether your prediction held by reading the axes?
2. Follow each instruction literally on a fresh load. Click each example and reset. Make sure no required control is hidden by another setting. If two traces coincide, explain how to reveal the one underneath.
3. Recalculate one worked result without the lab. Check units, signs, power versus amplitude, the reference level, timing, finite record length and rounding. Check at least one case that should fail.
4. Read the choices out of order. Each response should explain a different inference. Delete any choice that exists only to make the right one obvious. Test an alternative correct solution if more than one is allowed.
5. Cut any sentence that could be dropped unchanged into an unrelated tutorial. Avoid praise, fake urgency, unexplained abbreviations and summaries that merely repeat headings. Read the directions aloud.
6. Run `npm test`, `npm run build` and `npm run test:learning` against a running server. Check the full instrument with `npm run test:browser` after changing shared logic. See [validation](../VALIDATION.md).
7. Pilot with a beginner. Ask them to describe the result on a fresh example without prompting. Record where they stop, what they try and which label they misread. Revise that point first. An automated test cannot supply this evidence.

## Independent review prompt

~~~text
Read the lesson as someone who has completed only the preceding lessons.
Reproduce its examples and solve the challenge without using its answer.
Identify the first unsupported leap. Try the most plausible wrong
interpretation of each graph. Report the sentence, the conflicting
reading or missing prerequisite, and a precise fix. Distinguish a
numerical defect from an editorial preference. Do not invent problems
to fill a quota. Report any unverified claims.
~~~
