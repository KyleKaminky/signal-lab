import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  ChartNoAxesCombined,
  CircleStop,
  Crosshair,
  Download,
  FileDown,
  FolderOpen,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { algorithms, type Config } from '../model'
import { validateConfig } from '../simulation/presets'
import { draw, keyStyle, nearest } from './plot'
import {
  aggregate,
  axes,
  axisSettings,
  buildPlan,
  csv,
  defaults,
  metricKeys,
  numberText,
  outputs,
  valueText,
  type Metric,
  type Plan,
  type Progress,
  type Row,
  type Settings,
} from './sweep'
import './experiments.css'

function save(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.download = 'signal-lab-' + name
  anchor.href = url
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
const message = (e: unknown) => (e instanceof Error ? e.message : String(e))
function prepare(base: Config, s: Settings) {
  try {
    return { plan: buildPlan(base, s), error: '' }
  } catch (e) {
    return { plan: null, error: message(e) }
  }
}
function runSignature({ metric: _, ...rest }: Settings) {
  return JSON.stringify(rest)
}
type Status = 'Ready' | 'Running' | 'Pausing' | 'Paused' | 'Cancelled' | 'Complete' | 'Failed'
type Props = { config: Config; active: boolean; onLoad: (c: Config) => void }

export function Experiments({ config, active, onLoad }: Props) {
  const [setup, setSetup] = useState(() => defaults(config))
  const [snapshot, setSnapshot] = useState<Plan | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [status, setStatus] = useState<Status>('Ready')
  const [error, setError] = useState('')
  const [warnings, setWarnings] = useState<string[]>([])
  const [ci, setCi] = useState(true)
  const [log, setLog] = useState(true)
  const [hidden, setHidden] = useState<number[]>([])
  const [cursor, setCursor] = useState(-1)
  const [pin, setPin] = useState(false)
  const worker = useRef<Worker | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const [dimensions, setDimensions] = useState([0, 0])
  const busy = status === 'Running' || status === 'Paused' || status === 'Pausing'
  const baseKey = JSON.stringify(config)
  const previous = useRef(baseKey)
  const { axis, metric } = setup
  const spec = axes[axis]
  const isBer = metric === 'ber' || metric === 'berBefore'
  const stats = useMemo(() => (snapshot ? aggregate(snapshot, rows, metric) : []), [snapshot, rows, metric])
  const draft = useMemo(() => prepare(config, setup), [config, setup])
  const stale =
    snapshot &&
    (JSON.stringify(snapshot.base) !== baseKey || runSignature(snapshot.settings) !== runSignature(setup))
  const patch = (p: Partial<Settings>) => {
    setError('')
    setSetup((s) => ({ ...s, ...p }))
  }

  useEffect(() => {
    if (active && !busy && previous.current !== baseKey) {
      previous.current = baseKey
      setSetup(defaults(config))
      setError('')
    }
  }, [config, baseKey, busy, active])
  useEffect(() => () => worker.current?.terminate(), [])
  useEffect(() => {
    if (!active || !canvas.current) return
    const ro = new ResizeObserver(([{ contentRect: r }]) => setDimensions([r.width, r.height]))
    ro.observe(canvas.current)
    return () => ro.disconnect()
  }, [active, snapshot])
  const selected = cursor >= 0 ? cursor : (rows.at(-1)?.x ?? 0)
  const plot = useMemo(
    () =>
      snapshot && {
        plan: snapshot,
        grid: stats,
        hidden,
        metric,
        log: isBer && log,
        ci,
        cursor: selected,
        pinned: pin,
      },
    [snapshot, stats, hidden, metric, isBer, log, ci, selected, pin],
  )
  useEffect(() => {
    if (canvas.current && plot && active) draw(canvas.current, dimensions[0], dimensions[1], plot)
  }, [dimensions, plot, active])

  const stop = () => {
    worker.current?.terminate()
    worker.current = null
  }
  const run = () => {
    if (!draft.plan || busy) return
    stop()
    setSnapshot(draft.plan)
    setRows([])
    setWarnings([])
    setHidden([])
    setCursor(-1)
    setPin(false)
    setError('')
    setStatus('Running')
    try {
      const w = new Worker(new URL('./sweep.worker.ts', import.meta.url), { type: 'module' })
      worker.current = w
      w.onmessage = ({ data }: MessageEvent<Progress>) => {
        if (worker.current !== w) return
        if (data.rows.length) setRows((prev) => prev.concat(data.rows))
        if (data.warnings?.length) setWarnings((prev) => [...new Set([...prev, ...data.warnings!])])
        if (data.paused) setStatus('Paused')
        if (data.done) {
          setStatus(data.error ? 'Failed' : 'Complete')
          setError(data.error ?? '')
          stop()
        }
      }
      w.onerror = (e) => {
        if (worker.current === w) {
          setError(e.message || 'Sweep worker failed')
          setStatus('Failed')
          stop()
        }
      }
      w.postMessage({ type: 'start', plan: draft.plan })
    } catch (e) {
      setError(message(e))
      setStatus('Failed')
      stop()
    }
  }
  const saveSetup = () => {
    const data = { format: 'signal-lab-sweep/1', base: config, settings: setup }
    save('sweep.json', new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  }
  const readSetup = async (f: File) => {
    try {
      if (f.size > 1_000_000) throw Error('Configuration exceeds 1 MB.')
      const data = JSON.parse(await f.text())
      if (data?.format !== 'signal-lab-sweep/1') throw Error('Choose a Signal Lab sweep JSON.')
      const base = validateConfig(data.base)
      const { settings } = buildPlan(base, data.settings)
      previous.current = JSON.stringify(base)
      onLoad(base)
      setSetup(settings)
      setError('')
    } catch (e) {
      setError(message(e))
    }
  }
  const png = () => {
    if (!plot) return
    const image = document.createElement('canvas')
    draw(image, Math.max(dimensions[0], 850), Math.max(dimensions[1], 450), plot, true)
    image.toBlob((blob) => {
      if (blob) save(`${metric}.png`, blob)
    }, 'image/png')
  }
  const numeric = (key: 'min' | 'max' | 'step' | 'trials' | 'seed', title: string) => (
    <label>
      {title}
      <input
        type="number"
        step={spec.integer || key === 'trials' || key === 'seed' ? 1 : 'any'}
        value={Number.isFinite(setup[key]) ? setup[key] : ''}
        disabled={key === 'seed' && !!setup.seeds.trim()}
        onChange={(e) => patch({ [key]: e.target.valueAsNumber })}
      />
    </label>
  )
  const scope = snapshot?.base ?? config
  const visibleAxis = snapshot?.settings.axis ?? axis
  const axisUnit = axes[visibleAxis].unit
  const count = snapshot?.total ?? draft.plan?.total ?? 0
  const pct = count ? (rows.length / count) * 100 : 0
  const toggle = (s: number) =>
    setHidden((values) => (values.includes(s) ? values.filter((i) => i !== s) : [...values, s]))
  const colorMark = (s: number) => {
    if (!snapshot) return null
    const { color, dashed } = keyStyle(snapshot, s)
    return (
      <i className="exp-dot" style={{ borderColor: color, borderTopStyle: dashed ? 'dashed' : 'solid' }} />
    )
  }

  return (
    <section className="exp" aria-label="Experiments">
      <aside>
        <header>
          <SlidersHorizontal size={15} />
          Sweep setup
          <span />
          <button
            title="Use current lab defaults"
            disabled={busy}
            onClick={() => {
              setError('')
              setSetup(defaults(config))
            }}
            aria-label="Reset sweep"
          >
            <RotateCcw size={14} />
          </button>
        </header>
        <fieldset disabled={busy}>
          <div className="exp-section">
            <label className="exp-stack">
              Independent variable
              <select
                value={axis}
                title={spec.tip}
                onChange={(e) => patch(axisSettings(e.target.value, config))}
              >
                {Object.entries(axes).map(([k, s]) => (
                  <option key={k} value={k}>
                    {s.name}
                    {s.unit ? ' (' + s.unit + ')' : ''}
                  </option>
                ))}
              </select>
            </label>
            {spec.source && (
              <label>
                Source
                <select value={setup.sourceId} onChange={(e) => patch({ sourceId: +e.target.value })}>
                  {!config.sources.some((s) => s.enabled) && <option value="-1">None enabled</option>}
                  {config.sources
                    .filter((s) => s.enabled)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        #{s.id} {s.kind}
                        {axis === 'bandwidth' ? ' → Band-limited' : ''}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {axis === 'hardware' ? (
              <div className="exp-float">Float / 8-bit / 12-bit / 16-bit</div>
            ) : (
              <div className="exp-trio">
                {numeric('min', 'Min')}
                {numeric('max', 'Max')}
                {numeric('step', 'Step')}
              </div>
            )}
          </div>
          <div className="exp-section">
            <h3>Monte Carlo</h3>
            <div className="exp-pair">
              {numeric('trials', 'Trials / point')}
              {numeric('seed', 'First seed')}
            </div>
            <details open={setup.seeds ? true : undefined}>
              <summary title="By default, seeds increment from First seed for each trial.">
                Explicit seeds
              </summary>
              <input
                aria-label="Explicit seeds"
                placeholder="Comma-separated"
                value={setup.seeds}
                maxLength={12000}
                onChange={(e) => patch({ seeds: e.target.value })}
              />
            </details>
          </div>
          <div className="exp-section">
            <h3>Cancellation algorithms</h3>
            <div className="exp-algorithms">
              {algorithms.map((method) => (
                <label key={method}>
                  <input
                    type="checkbox"
                    checked={setup.methods.includes(method)}
                    onChange={(e) =>
                      patch({
                        methods: e.target.checked
                          ? [...setup.methods, method]
                          : setup.methods.filter((m) => m !== method),
                      })
                    }
                  />
                  {method}
                </label>
              ))}
            </div>
            <label
              className="exp-both"
              title="Compare ideal pre-ADC subtraction and post-ADC processing on the same samples."
            >
              <input
                type="checkbox"
                checked={setup.compareStages}
                onChange={(e) => patch({ compareStages: e.target.checked })}
              />
              Compare pre- and post-ADC
            </label>
          </div>
        </fieldset>
        <div className="exp-section exp-files">
          <button
            title="Save sweep and current lab configuration as JSON"
            disabled={!draft.plan}
            onClick={saveSetup}
          >
            <FileDown size={14} />
            Save sweep
          </button>
          <button
            title="Load sweep JSON and replace lab settings"
            disabled={busy}
            onClick={() => file.current?.click()}
          >
            <FolderOpen size={14} />
            Load sweep
          </button>
          <input
            type="file"
            hidden
            ref={file}
            accept=".json"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void readSetup(f)
              e.target.value = ''
            }}
          />
        </div>
      </aside>

      <div className="exp-main">
        <div className="exp-run">
          <button className="exp-start" disabled={busy || !draft.plan} onClick={run}>
            <Play size={14} fill="currentColor" />
            Run sweep
          </button>
          <button
            disabled={!busy || status === 'Pausing'}
            onClick={() => {
              const pause = status !== 'Paused'
              worker.current?.postMessage({ type: pause ? 'pause' : 'resume' })
              setStatus(pause ? 'Pausing' : 'Running')
            }}
          >
            {status === 'Paused' ? <Play size={14} /> : <Pause size={14} />}
            {status === 'Paused' ? 'Resume' : 'Pause'}
          </button>
          <button
            disabled={!busy}
            onClick={() => {
              stop()
              setStatus('Cancelled')
            }}
          >
            <CircleStop size={14} />
            Cancel
          </button>
          <span className="exp-state" aria-live="polite">
            {status}
          </span>
          <progress max={100} value={pct} aria-label="Sweep progress" />
          <output>
            {rows.length.toLocaleString()} / {count.toLocaleString()} <small>runs</small>
          </output>
        </div>
        {(error || draft.error) && (
          <div className="exp-error" role="alert">
            {error || draft.error}
          </div>
        )}
        {stale && (
          <div className="exp-note">
            Showing previous setup · {draft.plan?.total.toLocaleString() ?? '—'} runs in new sweep
          </div>
        )}
        <div className="exp-chart">
          <header>
            <Activity size={15} />
            Mean
            <select
              aria-label="Output metric"
              value={metric}
              onChange={(e) => patch({ metric: e.target.value as Metric })}
            >
              {metricKeys.map((k) => (
                <option key={k} value={k}>
                  {outputs[k][0]}
                </option>
              ))}
            </select>
            <label title="Pointwise Student t intervals over independent trial means. Hidden when variance cannot be estimated or is zero.">
              <input type="checkbox" checked={ci} onChange={(e) => setCi(e.target.checked)} />
              95% CI
            </label>
            {isBer && (
              <label title="Logarithmic scale with a separate row for observed zeros">
                <input type="checkbox" checked={log} onChange={(e) => setLog(e.target.checked)} />
                Log BER
              </label>
            )}
            <span />
            <button
              disabled={!rows.length}
              title="All trial metrics and selected interval"
              onClick={() =>
                snapshot && save('trials.csv', new Blob([csv(snapshot, rows, metric)], { type: 'text/csv' }))
              }
            >
              <Download size={13} />
              CSV
            </button>
            <button
              disabled={!rows.length || hidden.length === snapshot?.series.length}
              title="Export chart with legend"
              onClick={png}
            >
              <Download size={13} />
              PNG
            </button>
          </header>
          <div className="exp-plot">
            {snapshot ? (
              <canvas
                ref={canvas}
                tabIndex={0}
                aria-label={outputs[metric][0] + ' versus ' + axes[visibleAxis].name}
                title="Click to pin or release. Use ← and → to step."
                onPointerMove={(e) => {
                  if (!pin)
                    setCursor(
                      nearest(
                        dimensions[0],
                        e.clientX - e.currentTarget.getBoundingClientRect().left,
                        snapshot.values.length,
                      ),
                    )
                }}
                onPointerLeave={() => {
                  if (!pin) setCursor(-1)
                }}
                onClick={(e) => {
                  setPin(!pin)
                  setCursor(
                    nearest(
                      dimensions[0],
                      e.clientX - e.currentTarget.getBoundingClientRect().left,
                      snapshot.values.length,
                    ),
                  )
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setPin(false)
                    setCursor(-1)
                    return
                  }
                  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
                  e.preventDefault()
                  setPin(true)
                  setCursor(
                    Math.max(
                      0,
                      Math.min(snapshot.values.length - 1, selected + (e.key === 'ArrowLeft' ? -1 : 1)),
                    ),
                  )
                }}
              />
            ) : (
              <div className="exp-empty">
                <ChartNoAxesCombined size={29} strokeWidth={1.4} />
                <strong>
                  {outputs[metric][0]} vs. {spec.name}
                </strong>
                <div>
                  {draft.plan
                    ? `${draft.plan.values.length} points × ${draft.plan.series.length} traces × ${setup.trials} trials`
                    : 'Check sweep settings'}
                </div>
              </div>
            )}
          </div>
          <div className="exp-legend">
            {snapshot?.series.map((s, i) => (
              <button
                key={i}
                title="Toggle trace"
                aria-pressed={!hidden.includes(i)}
                onClick={() => toggle(i)}
              >
                {colorMark(i)}
                {s.label}
              </button>
            ))}
            <span />
            {!!warnings.length && (
              <small className="exp-warning" title={warnings.join('\n')}>
                {warnings.some((w) => w.includes('Nonlinear'))
                  ? 'Nonlinear · paired metrics'
                  : warnings.some((w) => w.includes('analog'))
                    ? 'Idealized pre-ADC'
                    : 'Model notes'}{' '}
                ({warnings.length})
              </small>
            )}
            <output>
              {scope.signal.modulation} · {scope.n.toLocaleString()} Sa
              {!(snapshot?.settings ?? setup).compareStages && ' · ' + scope.cancel.stage}
            </output>
          </div>
        </div>
        <div className="exp-values">
          <header>
            <Crosshair size={15} />
            Cursor
            {snapshot && (
              <output>
                {axes[visibleAxis].name} &nbsp;{valueText(visibleAxis, snapshot.values[selected])} {axisUnit}
              </output>
            )}
            <span />
            {pin && (
              <button
                onClick={() => {
                  setPin(false)
                  setCursor(-1)
                }}
              >
                Release
              </button>
            )}
            <small title="Defined trials out of all completed trials. Missing observations such as non-convergence are excluded.">
              n = valid / completed
            </small>
          </header>
          <div className="exp-table">
            <table>
              <thead>
                <tr>
                  <th>Algorithm</th>
                  <th>n</th>
                  <th>Mean {outputs[metric][1]}</th>
                  <th>Std. dev.</th>
                  <th>95% low</th>
                  <th>95% high</th>
                </tr>
              </thead>
              <tbody>
                {snapshot?.series.map((s, i) => {
                  const cell = stats[i][selected]
                  return (
                    <tr key={i}>
                      <td>
                        {colorMark(i)}
                        {s.label}
                      </td>
                      <td>
                        {cell.n} / {cell.total}
                      </td>
                      {[cell.mean, cell.sd, cell.low, cell.high].map((v, j) => (
                        <td key={j} title={Number.isNaN(v) ? 'Undefined' : String(v)}>
                          {numberText(v)}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!snapshot && <div className="exp-start-note">Run sweep to acquire samples</div>}
          </div>
        </div>
      </div>
    </section>
  )
}
