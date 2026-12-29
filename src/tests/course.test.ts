import { expect, test } from 'vitest'
import katex from 'katex'
import { labs, lessons, paths, link, settings } from '../learn/course'
import type { Values } from '../learn/types'
import { validateConfig } from '../simulation/presets'

test('course navigation has unique, stable targets', () => {
  expect(paths.map((p) => p.lessons.length)).toEqual([8, 10, 10])
  expect(labs.map((l) => l.id)).toEqual(['signal', 'fourier', 'iq', 'modulation', 'interference'])
  expect(new Set(lessons.map((l) => l.slug)).size).toBe(28)
})
test.each(lessons)('$slug has renderable math, feedback and reproducible examples', (lesson) => {
  const lab = labs.find((l) => l.id === lesson.lab)!
  const { check, demo } = lesson
  expect(check.answers[check.correct]).toBeDefined()
  expect(new Set(check.answers.map((a) => a.why)).size).toBe(check.answers.length)
  expect(lesson.sources.length).toBeGreaterThan(0)
  for (const source of lesson.sources) expect(new URL(source.url).protocol).toBe('https:')
  JSON.stringify(lesson, (key, value) => {
    if (typeof value === 'string') {
      expect((value.match(/\$/g)?.length ?? 0) % 2).toBe(0)
      const tex = key === 'formula' ? [value] : [...value.matchAll(/\$([^$]+)\$/g)].map((m) => m[1])
      for (const formula of tex) katex.renderToString(formula, { throwOnError: true, trust: false })
    }
    return value
  })
  const setups: Values[] = [
    {},
    ...(demo.compare ?? []).map((e) => e.values),
    ...lesson.sections.flatMap((s) => (s.example ? [s.example.values] : [])),
  ]
  for (const extra of setups) {
    const patch = { ...demo.setup, ...extra },
      values = settings(lab, patch)
    expect(values).toMatchObject(patch)
    const url = new URLSearchParams(link('#/labs/' + lab.id, values, lesson.slug).split('?')[1])
    expect(settings(lab, {}, url)).toEqual(values)
    if (lab.toConfig) expect(() => validateConfig(lab.toConfig!(values))).not.toThrow()
  }
})
test('setup links clamp inputs, reject unknown keys and use valid discrete steps', () => {
  const values = settings(
    labs[0],
    {},
    new URLSearchParams('frequency=-5&amplitude=1.579&span=NaN&notAControl=1'),
  )
  expect(values).toMatchObject({ frequency: 100, amplitude: 1.6, span: 5 })
  expect(values).not.toHaveProperty('notAControl')
})
test('the B-bin reading follows the whistle in the measured spectrum', () => {
  const lab = labs[1],
    start = { tone: 1000, other: 2500, amount: 0.5, rate: 8000, length: 1 }
  const read = (v: Values) =>
    lab
      .run(settings(lab, { ...start, ...v }))
      .readings.slice(10)
      .map((r) => r.value)
  expect(read({})).toEqual(['2500 Hz', '0.500 V'])
  expect(read({ amount: 0 })).toEqual(['2500 Hz', '0.000 V'])
  expect(read({ other: 2000 })).toEqual(['2000 Hz', '0.500 V'])
})
