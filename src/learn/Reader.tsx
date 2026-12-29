import { useState, useEffect, useRef } from 'react'
import {
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Check,
  CircleCheck,
  Circle,
  ArrowUpRight,
  SquareFunction,
  CodeXml,
  AudioWaveform,
  Crosshair,
  Lightbulb,
  Undo2,
  FlaskConical,
  ChartScatter,
  Radio,
  BookOpen,
  ListChecks,
} from 'lucide-react'
import { Text, MathText } from './Text'
import { paths, pad, lessons, labs, link } from './course'
import { Demo, useModel } from './Measure'
import type { Lesson, Values } from './types'

type Progress = { done: string[]; mark: (slug: string, complete: boolean) => void }
export function Contents({ current, done }: { current: Lesson; done: string[] }) {
  const active = paths.findIndex((p) => p.lessons.includes(current))
  const [expanded, set] = useState([active])
  const icons = [AudioWaveform, ChartScatter, Radio]
  useEffect(() => {
    set((prev) => (prev.includes(active) ? prev : [active]))
  }, [active])
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('.course-map a[aria-current]')
    if (el && el.getBoundingClientRect().bottom > innerHeight - 50) el.scrollIntoView({ block: 'nearest' })
  }, [current, expanded])
  return (
    <nav className="course-map" aria-label="Learning paths">
      <div className="map-summary">
        <div>
          <strong>Learning paths</strong>
          <span>
            {done.length} / {lessons.length}
          </span>
        </div>
        <progress max={lessons.length} value={done.length} aria-label="Lessons completed" />
      </div>
      {paths.map((path, i) => {
        const open = expanded.includes(i),
          Icon = icons[i]
        return (
          <section key={i} className={active === i ? 'current-path' : ''}>
            <button
              aria-expanded={open}
              onClick={() => set((prev) => (open ? prev.filter((n) => n !== i) : [...prev, i]))}
            >
              <Icon size={19} />
              <span>
                <small>Path {pad(i + 1)}</small>
                {path.title}
              </span>
              {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </button>
            {open &&
              path.lessons.map((l, j) => (
                <a key={l.slug} aria-current={current === l ? 'page' : undefined} href={'#/learn/' + l.slug}>
                  {done.includes(l.slug) ? (
                    <CircleCheck size={16} aria-label="Completed" />
                  ) : (
                    <span>{pad(j + 1)}</span>
                  )}
                  {l.title}
                </a>
              ))}
          </section>
        )
      })}
    </nav>
  )
}

function Copy({ code }: { code: string }) {
  const [copied, show] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => show(false), 2400)
    return () => clearTimeout(t)
  }, [copied])
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code)
          show(true)
        } catch {
          window.prompt('Copy code', code)
        }
      }}
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}
function Prose({ section }: { section: Lesson['sections'][number] }) {
  return (
    <>
      {section.paragraphs.map((p, i) => (
        <p key={i}>
          <Text value={p} />
        </p>
      ))}
      {section.formula && <MathText value={section.formula} block />}
      {section.after?.map((p, i) => (
        <p key={i}>
          <Text value={p} />
        </p>
      ))}
    </>
  )
}

function Outline({ lesson, url, title }: { lesson: Lesson; url: string; title: string }) {
  const [selected, pick] = useState('preview')
  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>('.lesson [data-chapter]')
    const scroll = () => {
      let current = 'preview'
      for (const el of elements) if (el.getBoundingClientRect().top <= 180) current = el.id
      pick(current)
    }
    window.addEventListener('scroll', scroll, { passive: true })
    scroll()
    return () => window.removeEventListener('scroll', scroll)
  }, [])
  return (
    <nav className="outline" aria-label="On this page">
      <strong>On this page</strong>
      {['Try it', ...lesson.sections.map((s) => s.title), 'Quick check', 'Challenge'].map((s, i) => {
        const id =
          i === 0
            ? 'preview'
            : i <= lesson.sections.length
              ? 'section-' + (i - 1)
              : i === lesson.sections.length + 1
                ? 'quiz'
                : 'challenge'
        return (
          <button
            key={i}
            aria-current={selected === id ? 'location' : undefined}
            onClick={() => document.getElementById(id)?.scrollIntoView()}
          >
            {s}
          </button>
        )
      })}
      <a href={url}>
        <FlaskConical size={16} />
        {title}
        <ArrowUpRight size={14} />
      </a>
    </nav>
  )
}
export function Reader({ lesson, query, done, mark }: { lesson: Lesson; query: URLSearchParams } & Progress) {
  const lab = labs.find((x) => x.id === lesson.lab)!,
    model = useModel(lab, lesson.demo.setup, query)
  const { check, challenge, slug } = lesson
  const [answer, choose] = useState<number>(),
    [started, begin] = useState(false)
  const [checkRequested, request] = useState(false)
  const [attempt, tryIt] = useState<{ values: Values; pass: boolean }>()
  const [showHint, hint] = useState(false)
  const ref = useRef<HTMLElement>(null)
  const path = paths.find((p) => p.lessons.includes(lesson))!,
    id = lessons.indexOf(lesson)
  const prev = lessons[id - 1],
    next = lessons[id + 1],
    completed = done.includes(slug)
  const url = link('#/labs/' + lab.id, model.values, slug)
  const passed = attempt?.pass && attempt.values === model.values
  useEffect(() => {
    if (!checkRequested || model.pending || !model.view) return
    request(false)
    const pass = challenge.verify(model.values, model.view)
    tryIt({ values: model.values, pass })
    if (pass && answer === check.correct) mark(slug, true)
  }, [checkRequested, model.pending, model.values, model.view])
  return (
    <main className="reading">
      <article className="lesson">
        <div className="breadcrumb">
          <span>{path.title}</span>
          <ChevronRight size={14} />
          Lesson {pad(path.lessons.indexOf(lesson) + 1)} of {pad(path.lessons.length)}
        </div>
        <h1>{lesson.title}</h1>
        <p className="lesson-lead">
          <Text value={lesson.lead} />
        </p>
        {lesson.intro?.map((p, i) => (
          <p key={i}>
            <Text value={p} />
          </p>
        ))}
        <section ref={ref} data-chapter id="preview">
          <Demo model={model} lesson={lesson} />
        </section>
        {lesson.sections.map((section, i) => (
          <section key={i} data-chapter id={'section-' + i}>
            <h2>{section.title}</h2>
            <Prose section={section} />
            {section.example && (
              <button
                className="example"
                onClick={() => {
                  model.apply(section.example!.values)
                  ref.current?.scrollIntoView()
                }}
              >
                <Undo2 size={16} />
                {section.example.label}
              </button>
            )}
          </section>
        ))}
        <div className="extras">
          {lesson.derivation && (
            <details>
              <summary>
                <SquareFunction size={19} />
                {lesson.derivation.title}
                <ChevronDown size={17} />
              </summary>
              <Prose section={lesson.derivation} />
            </details>
          )}
          {lesson.python && (
            <details>
              <summary>
                <CodeXml size={19} />
                Check with Python
                <ChevronDown size={17} />
              </summary>
              <div className="snippet">
                <Copy code={lesson.python} />
                <pre>{lesson.python}</pre>
              </div>
            </details>
          )}
        </div>
        <section id="quiz" data-chapter>
          <h2>
            <ListChecks />
            Quick check
          </h2>
          <p>
            <Text value={check.question} />
          </p>
          <div className="quiz-list">
            {check.answers.map((a, i) => (
              <button
                key={i}
                aria-pressed={answer === i}
                className={answer === i ? (i === check.correct ? 'correct' : 'mistake') : ''}
                onClick={() => {
                  choose(i)
                  if (i === check.correct && passed) mark(slug, true)
                }}
              >
                <span>{String.fromCharCode(65 + i)}</span>
                <div>
                  <Text value={a.text} />
                </div>
                {answer === i && i === check.correct && <Check size={19} />}
              </button>
            ))}
          </div>
          {answer !== undefined && (
            <div role="status" className={'response ' + (answer === check.correct ? 'correct' : 'mistake')}>
              <strong>{answer === check.correct ? 'Correct. ' : 'Try again. '}</strong>
              <Text value={check.answers[answer].why} />
            </div>
          )}
        </section>
        <section id="challenge" data-chapter>
          <h2>
            <Crosshair />
            Challenge
          </h2>
          <p>
            <Text value={challenge.task} />
          </p>
          {started && <Demo model={model} lesson={lesson} exercise />}
          <div className="challenge-actions">
            {started ? (
              <button
                className="primary"
                disabled={!!model.error || checkRequested}
                onClick={() => {
                  model.start('')
                  request(true)
                }}
              >
                {checkRequested ? 'Checking…' : 'Check settings'}
              </button>
            ) : (
              <button
                className="primary"
                onClick={() => {
                  model.apply({})
                  begin(true)
                }}
              >
                Start challenge
                <ArrowRight size={16} />
              </button>
            )}
            <button className="exercise-hint" aria-expanded={showHint} onClick={() => hint(!showHint)}>
              <Lightbulb size={16} />
              {showHint ? 'Hide hint' : 'Show hint'}
            </button>
          </div>
          {showHint && (
            <p className="help-line">
              <Text value={challenge.hint} />
            </p>
          )}
          {attempt?.values === model.values && (
            <div role="status" className={'response ' + (passed ? 'correct' : 'mistake')}>
              {passed ? (
                <Text value={challenge.success} />
              ) : (
                <>The current settings miss the target. {!showHint && <Text value={challenge.hint} />}</>
              )}
            </div>
          )}
          {attempt && !attempt.pass && (
            <details className="solution">
              <summary>Show one solution</summary>
              Start from Reset, then set
              <ul>
                {Object.entries(challenge.solution).map(([key, n]) => {
                  const c = lab.controls.find((c) => c.key === key)!
                  return (
                    <li key={key}>
                      {c.label} to <strong>{c.options?.[n] ?? [n, c.unit].join(' ')}</strong>
                    </li>
                  )
                })}
              </ul>
              <Text value={challenge.success} />
            </details>
          )}
        </section>
        <div className="references">
          <strong>
            <BookOpen size={17} />
            Further reading
          </strong>
          {lesson.sources.map((s, i) => (
            <a key={i} href={s.url} target="_blank" rel="noopener noreferrer">
              {s.title}
              <ArrowUpRight size={14} />
            </a>
          ))}
        </div>
        <div className="finish">
          <button className="complete" aria-pressed={completed} onClick={() => mark(slug, !completed)}>
            {completed ? <CircleCheck size={18} /> : <Circle size={18} />}
            {completed ? 'Lesson complete' : 'Mark complete'}
          </button>
          <span className="grow" />
          {prev && (
            <a
              aria-label={'Previous lesson — ' + prev.title}
              title={prev.title}
              href={'#/learn/' + prev.slug}
            >
              <ArrowLeft size={18} />
              Previous
            </a>
          )}
          <a className="primary" href={next ? '#/learn/' + next.slug : '#/labs'}>
            {next ? 'Next lesson' : 'Browse labs'}
            <ArrowRight size={18} />
          </a>
        </div>
      </article>
      <Outline lesson={lesson} url={url} title={lab.title} />
    </main>
  )
}
