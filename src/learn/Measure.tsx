import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  CircleHelp,
  Pause,
  Play,
  RotateCcw,
  ArrowUpRight,
  Check,
  Link2,
  SlidersHorizontal,
} from 'lucide-react'
import { Scope, ink } from './Chart'
import { adjust, settings, link } from './course'
import type { Lab, Lesson, Control, Values, View } from './types'
import { Text } from './Text'

function useSimulation(lab: Lab, values: Values) {
  const worker = useRef<Worker | null>(null)
  const [result, set] = useState<{ view?: View; values?: Values; error?: string }>({})
  const counter = useRef(0)
  useEffect(() => {
    const w = new Worker(new URL('./lab.worker.ts', import.meta.url), { type: 'module' })
    w.onerror = (e) => set({ error: e.message || 'Simulation worker failed to load.' })
    worker.current = w
    return () => {
      w.terminate()
      worker.current = null
    }
  }, [lab])
  useEffect(() => {
    const w = worker.current!,
      id = ++counter.current
    const time = setTimeout(
      () => w.postMessage({ lab: lab.id, values, id }),
      lab.id === 'interference' ? 55 : 12,
    )
    w.onmessage = ({ data }) => {
      if (data.id === id) set({ ...data, values })
    }
    return () => clearTimeout(time)
  }, [lab, values])
  return { view: result.view, pending: values !== result.values, error: result.error }
}
export function useModel(lab: Lab, base: Values, query: URLSearchParams) {
  const [values, set] = useState(() => settings(lab, base, query))
  const [play, start] = useState('')
  const [revision, bump] = useState(0)
  const data = useSimulation(lab, values)
  useEffect(() => {
    const c = lab.controls.find((x) => x.key === play)
    if (!c) return
    const tick = setInterval(
      () =>
        set((prev) => ({ ...prev, [play]: prev[play] >= c.max ? c.min : adjust(c, prev[play] + c.step) })),
      lab.id === 'iq' ? 65 : 170,
    )
    return () => clearInterval(tick)
  }, [play, lab])
  function apply(patch: Values) {
    bump((r) => r + 1)
    start('')
    set(settings(lab, { ...base, ...patch }))
  }
  function edit(c: Control, n: number) {
    if (c.key === play) start('')
    set((prev) => ({ ...prev, [c.key]: adjust(c, n) }))
  }
  return { ...data, values, apply, edit, play, start, lab, revision }
}
type Model = ReturnType<typeof useModel>
function Knob({ c, model }: { c: Control; model: Model }) {
  const { play, start, values, edit } = model,
    n = values[c.key]
  const [draft, write] = useState<string>(),
    [help, tell] = useState(false)
  if (c.when && !c.when(values)) return null
  return (
    <div className="knob">
      <div className="knob-top">
        <span>{c.label}</span>
        {c.help && (
          <button
            className="hint-button"
            title={c.help}
            aria-expanded={help}
            aria-label={'Explain ' + c.label}
            onClick={() => tell(!help)}
          >
            <CircleHelp size={14} />
          </button>
        )}
        <span className="grow" />
        {c.animate && (
          <button
            title={play === c.key ? 'Pause' : 'Play'}
            aria-label={play === c.key ? 'Pause' : 'Play'}
            className="animate-sample"
            onClick={() => start(play === c.key ? '' : c.key)}
          >
            {play === c.key ? <Pause size={15} /> : <Play size={15} />}
          </button>
        )}
        {c.options ? (
          <select value={n} aria-label={c.label} onChange={(e) => edit(c, +e.target.value)}>
            {c.options.map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
        ) : (
          <label>
            <input
              aria-label={c.label}
              type="number"
              min={c.min}
              max={c.max}
              step={c.step}
              value={draft ?? n}
              onChange={(e) => write(e.currentTarget.value)}
              onFocus={(e) => {
                if (c.animate) start('')
                e.currentTarget.select()
              }}
              onBlur={() => {
                if (draft?.trim()) edit(c, Number(draft))
                write(undefined)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
                if (e.key === 'Escape') write(undefined)
              }}
            />
            {c.unit && <span>{c.unit}</span>}
          </label>
        )}
      </div>
      {!c.options && (
        <input
          aria-label={c.label + ' slider'}
          aria-valuetext={n + (c.unit ? ' ' + c.unit : '')}
          type="range"
          min={c.min}
          max={c.max}
          step={c.step}
          value={n}
          style={{ '--pct': (100 * (n - c.min)) / (c.max - c.min) + '%' } as CSSProperties}
          onChange={(e) => edit(c, +e.target.value)}
        />
      )}
      {help && <p className="knob-help">{c.help}</p>}
    </div>
  )
}
function Plots({ model, lesson }: { model: Model; lesson?: Lesson }) {
  const { view, error, pending } = model
  if (error)
    return (
      <div role="alert" className="trace-error">
        {error}
      </div>
    )
  if (!view)
    return (
      <div className="trace-load" role="status">
        Computing samples…
      </div>
    )
  const charts = lesson ? lesson.demo.charts.map((i) => view.charts[i]) : view.charts
  const readings = lesson ? lesson.demo.readings.map((i) => view.readings[i]) : view.readings
  return (
    <div className="sample-data" aria-busy={pending}>
      <div className="trace-area" data-count={charts.length}>
        {charts.map((chart, i) => (
          <Scope key={model.revision + '-' + i} chart={chart} full={!lesson} />
        ))}
      </div>
      <div className="readouts">
        {readings.map(({ label, value, color }, i) => (
          <div key={i}>
            <span>{label}</span>
            <strong style={{ color: color && ink[color] }}>{value}</strong>
          </div>
        ))}
      </div>
      {view.observation && (
        <div className="trace-observation">
          <Text value={view.observation} />
        </div>
      )}
    </div>
  )
}
function Reset({ model }: { model: Model }) {
  return (
    <button className="reset-demo" onClick={() => model.apply({})} title="Restore starting values">
      <RotateCcw size={14} />
      Reset
    </button>
  )
}
export function Demo({
  model,
  lesson,
  exercise = false,
}: {
  model: Model
  lesson: Lesson
  exercise?: boolean
}) {
  const { demo, slug } = lesson,
    { lab, values, apply } = model
  return (
    <div className="demo">
      <div className="demo-bar">
        <SlidersHorizontal size={16} />
        {demo.title}
        <span className="grow" />
        <Reset model={model} />
      </div>
      <Plots model={model} lesson={lesson} />
      <div className="knob-row">
        {demo.keys.map((key) => (
          <Knob key={key} c={lab.controls.find((c) => c.key === key)!} model={model} />
        ))}
      </div>
      {!exercise && (
        <div className="demo-try">
          <div>
            <strong>Try it</strong> <Text value={demo.task} />
          </div>
          <div className="demo-links">
            {demo.compare?.map((setup) => (
              <button key={setup.label} onClick={() => apply(setup.values)}>
                {setup.label}
              </button>
            ))}
            <span className="grow" />
            <a href={link('#/labs/' + lab.id, values, slug)}>
              Open {lab.title}
              <ArrowUpRight size={15} />
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
function Share({ path }: { path: string }) {
  const [state, change] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => change(''), 3500)
    return () => clearTimeout(timer)
  }, [state])
  return (
    <button
      className="copy-url"
      title="Copy link with current settings"
      onClick={async () => {
        const url = new URL(path, location.href).href
        try {
          await navigator.clipboard.writeText(url)
          change('Copied')
        } catch {
          window.prompt('Link to this setup', url)
        }
      }}
    >
      {state ? <Check size={15} /> : <Link2 size={15} />}
      {state || 'Copy setup link'}
    </button>
  )
}
export function Bench({ lab, query, from }: { lab: Lab; query: URLSearchParams; from?: Lesson }) {
  const model = useModel(lab, {}, query),
    { values, apply } = model
  const groups = Array.from(new Set(lab.controls.map((c) => c.group)))
  const preset = lab.presets.findIndex((p) =>
    Object.entries(settings(lab, p.values)).every(([k, v]) => values[k] === v),
  )
  return (
    <div className="bench">
      <div className="bench-head">
        <h1>{lab.title}</h1>
        <select
          aria-label="Lab preset"
          value={preset}
          onChange={(e) => apply(lab.presets[+e.target.value].values)}
        >
          <option disabled value={-1}>
            Custom setup
          </option>
          {lab.presets.map((p, i) => (
            <option key={i} value={i}>
              {p.label}
            </option>
          ))}
        </select>
        <Reset model={model} />
        <span className="grow" />
        <Share path={link('#/labs/' + lab.id, values, from?.slug)} />
      </div>
      <div className="bench-layout">
        <aside aria-label="Lab controls">
          {groups.map((g) => (
            <details key={g ?? 'controls'} open>
              <summary>{g ?? 'Controls'}</summary>
              {lab.controls
                .filter((c) => c.group === g)
                .map((c) => (
                  <Knob key={c.key} c={c} model={model} />
                ))}
            </details>
          ))}
        </aside>
        <Plots model={model} />
      </div>
    </div>
  )
}
