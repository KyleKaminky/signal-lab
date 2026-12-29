import { useEffect, useState, useRef } from 'react'
import {
  BookOpen,
  FlaskConical,
  PanelsTopLeft,
  PanelLeftOpen,
  FolderOpen,
  Save,
  Download,
  Play,
  Pause,
  StepForward,
  RotateCcw,
  LayoutGrid,
  Layers,
  ChevronDown,
  ChartNoAxesCombined,
  TriangleAlert,
  Shuffle,
} from 'lucide-react'
import { latest } from './simulation/latest'
import { Sidebar } from './components/Controls'
import { Workspace, layouts } from './components/Workspace'
import { Details, download } from './components/Details'
import { IconButton, Select, Num, fmt, berText } from './components/fields'
import { CaptureView, initialPlots, type Drawer, type Capture, type PlotOptions } from './components/state'
import { type History } from './components/plots'
import { Experiments } from './experiments/Experiments'
import { preset, presetNames, validateConfig } from './simulation/presets'
import type { Config } from './model'

export default function Instrument({
  initialConfig,
  returnTo,
  fromLesson,
}: {
  initialConfig?: Config
  returnTo: string
  fromLesson: boolean
}) {
  const [c, configure] = useState(() => initialConfig ?? preset(4)),
    [initial, remember] = useState(initialConfig?.seed ?? 1042)
  const [presetId, pick] = useState(initialConfig ? 0 : 4),
    [edited, customize] = useState(false)
  const [plots, setPlot] = useState(initialPlots)
  const [layout, setLayout] = useState(layouts[0]),
    [expanded, expand] = useState(-1)
  const [experiments, tab] = useState(false),
    [hidden, collapse] = useState(() => window.innerWidth < 920)
  const [drawer, setDrawer] = useState<Drawer>(null),
    [selected, choose] = useState(initialConfig?.sources[0]?.id ?? 1)
  const [data, capture] = useState<Capture>(),
    [history, log] = useState<History>([])
  const [running, run] = useState(false),
    [speed, rate] = useState(1),
    [busy, wait] = useState(true),
    [error, fail] = useState('')
  const [epoch, clear] = useState(0)
  const file = useRef<HTMLInputElement>(null)
  type Job = { config: Config; settings: PlotOptions['analysis']; epoch: number }
  type Reply = { id: number } & (Capture | { error: string })
  const submit = useRef<((job: Job) => void) | null>(null)
  const generation = useRef(0)
  const last = useRef<Config | null>(null)
  function show(key: Drawer) {
    setDrawer(key)
    if (key === 'Export IQ') run(false)
  }
  function setPlots(d: Partial<PlotOptions>) {
    setPlot((v) => ({ ...v, ...d }))
  }
  function change(fn: (config: Config) => void) {
    const d = structuredClone(c)
    fn(d)
    d.cancel.training = Math.min(d.n, d.cancel.training)
    d.signal.prefix = Math.min(d.signal.prefix, d.signal.subcarriers)
    d.signal.deviation = Math.min(d.fs / 2 - 1, d.signal.deviation)
    const analog = ['AM', 'FM', 'SSB'].includes(d.signal.modulation)
    d.signal.tone = Math.min(
      d.signal.tone,
      Math.floor((analog ? d.fs : 8000) / (d.signal.payload === 'Multitone' ? 4.5 : 2) - 1),
    )
    if (c.fs !== d.fs) {
      d.cancel.bandwidth = Math.min(d.fs, d.cancel.bandwidth)
      d.rx.bandwidth = Math.min(d.fs, d.rx.bandwidth)
      for (const s of d.sources) {
        s.chipRate = Math.min(s.chipRate, d.fs)
        s.bandwidth = Math.min(s.bandwidth, d.fs)
      }
    }
    customize(true)
    configure(d)
  }
  function load(config: Config, id = 0) {
    pick(id)
    customize(false)
    configure(config)
    remember(config.seed)
    choose(config.sources[0]?.id ?? 0)
    log([])
    run(false)
    fail('')
    clear((n) => n + 1)
  }
  function step() {
    configure((d) => ({ ...d, seed: (d.seed + 1) >>> 0 }))
  }
  function reset() {
    run(false)
    configure((d) => ({ ...d, seed: initial }))
    log([])
    clear((n) => n + 1)
  }
  useEffect(() => {
    const narrow = window.matchMedia('(max-width:919px)')
    const fit = () => collapse(narrow.matches)
    narrow.addEventListener('change', fit)
    return () => narrow.removeEventListener('change', fit)
  }, [])
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (drawer) show(null)
        else expand(-1)
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [drawer])
  useEffect(() => {
    const w = new Worker(new URL('./simulation/scope.worker.ts', import.meta.url), { type: 'module' })
    w.onerror = (ev) => {
      fail(ev.message || 'DSP worker unavailable')
      wait(false)
      run(false)
    }
    submit.current = latest<Job, Reply>(w, (job, packet, settled) => {
      if (job.epoch !== generation.current) return
      if (settled) wait(false)
      if ('error' in packet) {
        if (settled) {
          fail(packet.error)
          run(false)
        }
        return
      }
      const d = new CaptureView(packet)
      capture(d)
      if (settled && last.current !== job.config) {
        log((h) => [...h.slice(-127), d.result.metrics])
        last.current = job.config
      }
    })
    return () => {
      w.terminate()
      submit.current = null
    }
  }, [])
  useEffect(() => {
    generation.current = epoch
    wait(true)
    fail('')
    submit.current?.({ config: c, settings: plots.analysis, epoch })
  }, [c, plots.analysis, epoch])
  useEffect(() => {
    if (!running || busy) return
    const timer = setTimeout(step, 250 / speed)
    return () => clearTimeout(timer)
  }, [running, busy, speed])
  const props = { c, change, plots, setPlots, selected, choose, show, data }
  const m = data?.result.metrics
  const state = error ? 'Error' : running ? 'Running' : busy ? 'Computing' : 'Paused'
  const footer = m
    ? [
        ['SNR', fmt(m.snr, 1), 'dB', 'var(--green)'],
        ['SINR', fmt(m.sinr, 1), 'dB', 'var(--text)'],
        ['JSR', fmt(m.jsr, 1), 'dB', 'var(--orange)'],
        ['BER', berText(m.ber), '', 'var(--cyan)'],
        ['EVM', fmt(m.evm, 1), '%', 'var(--cyan)'],
        ['Depth', fmt(m.depth, 1), 'dB', 'var(--cyan)'],
        ['DSP', fmt(m.processing, 1), 'ms', 'var(--text)'],
        ['Samples', data!.config.n.toLocaleString(), '', 'var(--text)'],
      ]
    : []
  return (
    <div className="app">
      <header className="mainHeader">
        <a
          className="brand"
          href={returnTo}
          style={{ textDecoration: 'none' }}
          title={fromLesson ? 'Back to lesson' : 'All labs'}
        >
          <svg
            viewBox="0 0 34 28"
            width="33"
            height="27"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2 15h5L12 3l6 22 5-17 4 7h5" />
          </svg>
          Signal Lab
        </a>
        <a
          className="back-instrument"
          style={{ color: 'var(--cyan)', textDecoration: 'none', whiteSpace: 'nowrap' }}
          href={returnTo}
        >
          ← {fromLesson ? 'Lesson' : 'All labs'}
        </a>
        <nav>
          <button aria-label="Workspace" className={!experiments ? 'active' : ''} onClick={() => tab(false)}>
            <PanelsTopLeft />
            Workspace
          </button>
          <button
            aria-label="Experiments"
            className={experiments ? 'active' : ''}
            onClick={() => {
              tab(true)
              run(false)
            }}
          >
            <FlaskConical />
            Experiments
          </button>
        </nav>
        <div className="grow" />
        <div className="headerActions">
          <button onClick={() => show('Documentation')} title="Technical documentation">
            <BookOpen />
            <span>Docs</span>
          </button>
          <i className="divider" />
          <button
            onClick={() => download('signal-lab-' + c.seed + '.json', JSON.stringify(c, null, 2))}
            title="Save configuration"
          >
            <Save />
            <span>Save</span>
          </button>
          <button onClick={() => file.current?.click()} title="Load configuration">
            <FolderOpen />
            <span>Load</span>
          </button>
          <input
            hidden
            type="file"
            ref={file}
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f)
                try {
                  const d = JSON.parse(await f.text())
                  load(validateConfig(d.base ?? d))
                } catch (err) {
                  fail(String(err))
                }
            }}
          />
          <button
            className="exportBtn"
            disabled={!data || !!error || (busy && !running)}
            onClick={() => show('Export IQ')}
            title="Export simulated capture"
          >
            <Download />
            Export IQ
          </button>
        </div>
      </header>
      <div className="toolbar">
        <div className="preset">
          <Layers size={15} />
          <span className="presetCaption">Preset</span>
          <strong>
            {presetId ? presetNames[presetId - 1] : 'Loaded'}
            {edited ? ' *' : ''}
          </strong>
          <ChevronDown size={14} />
          <select
            aria-label="Preset"
            value={edited ? 0 : presetId}
            onChange={(e) => {
              const id = +e.target.value
              if (id) load(preset(id), id)
            }}
          >
            <option disabled value={0}>
              Select preset
            </option>
            {presetNames.map((v, i) => (
              <option key={v} value={i + 1}>
                {i + 1}. {v}
              </option>
            ))}
          </select>
        </div>
        <div className="transport">
          <button
            className="playBtn"
            disabled={running || !!error}
            onClick={() => {
              tab(false)
              run(true)
            }}
          >
            <Play size={14} fill="currentColor" />
            Play
          </button>
          <IconButton tip="Pause" disabled={!running} click={() => run(false)}>
            <Pause fill="currentColor" size={14} />
          </IconButton>
          <IconButton
            tip="Step one capture"
            click={() => {
              run(false)
              step()
            }}
          >
            <StepForward size={16} />
          </IconButton>
          <IconButton tip="Reset to starting seed" click={reset}>
            <RotateCcw size={15} />
          </IconButton>
          <Select
            title="Simulation speed"
            value={speed}
            options={[0.25, 0.5, 1, 2, 4]}
            names={['¼×', '½×', '1×', '2×', '4×']}
            onChange={rate}
          />
        </div>
        <i className="divider" />
        <label className="param">
          Sample rate
          <Num
            title="Sample rate"
            value={c.fs / 1e6}
            min={0.008}
            max={10}
            onChange={(v) => change((d) => (d.fs = Math.round(v * 1e6)))}
            unit="MS/s"
          />
        </label>
        <label className="param">
          Duration
          <Num
            title="Duration"
            value={(c.n * 1000) / c.fs}
            min={(1024 * 1000) / c.fs}
            max={(262144 * 1000) / c.fs}
            onChange={(v) => change((d) => (d.n = Math.round((v * c.fs) / 1000)))}
            unit="ms"
          />
        </label>
        <label className="param seed">
          Seed
          <Num
            title="Random seed"
            value={c.seed}
            min={0}
            max={4294967295}
            step={1}
            onChange={(v) => {
              change((d) => (d.seed = v))
              remember(v)
            }}
          />
          <IconButton
            tip="New random seed"
            click={() => {
              const v = crypto.getRandomValues(new Uint32Array(1))[0]
              change((d) => (d.seed = v))
              remember(v)
            }}
          >
            <Shuffle size={14} />
          </IconButton>
        </label>
        <span className="grow" />
        {!experiments && (
          <span className="layoutPick">
            <LayoutGrid size={15} />
            Layout
            <ChevronDown size={13} />
            <select
              title="Layout"
              aria-label="Layout"
              value={layout}
              onChange={(e) => {
                setLayout(e.target.value)
                expand(-1)
              }}
            >
              {layouts.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </span>
        )}
      </div>
      {error && (
        <div className="error">
          <TriangleAlert size={14} />
          {error} · Last successful capture retained <button onClick={() => fail('')}>Dismiss</button>
        </div>
      )}
      <main hidden={experiments} className="main">
        {!hidden ? (
          <Sidebar {...props} collapse={() => collapse(true)} />
        ) : (
          <IconButton tip="Open configuration" click={() => collapse(false)}>
            <PanelLeftOpen size={15} />
          </IconButton>
        )}
        <Workspace
          {...props}
          epoch={epoch}
          layout={layout}
          expanded={expanded}
          expand={expand}
          history={history}
        />
      </main>
      <div className="expWrap" hidden={!experiments}>
        <Experiments active={experiments} config={c} onLoad={load} />
      </div>
      <footer>
        <div className={'status ' + (running ? 'live' : '')}>
          <i className="dot" />
          {state}
        </div>
        <button
          className="meters"
          title="Open measurements · last workspace capture"
          onClick={() => show('Measurements')}
        >
          {footer.map(([key, value, unit, color]) => (
            <span key={key} className="meter">
              {key}
              <b style={{ color }}>{value}</b>
              {unit && <small>{unit}</small>}
            </span>
          ))}
        </button>
        {data?.result.warnings.length ? (
          <IconButton tip={data.result.warnings.join('\n')} click={() => show('Measurements')}>
            <TriangleAlert color="var(--yellow)" size={15} />
          </IconButton>
        ) : null}
        <IconButton tip="All measurements" click={() => show('Measurements')}>
          <ChartNoAxesCombined size={17} />
        </IconButton>
      </footer>
      <Details {...props} drawer={drawer} />
    </div>
  )
}
