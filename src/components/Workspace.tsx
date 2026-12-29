import { useState, type PointerEvent } from 'react'
import {
  Maximize2,
  Minimize2,
  Settings2,
  ChevronDown,
  Snowflake,
  Activity,
  Radio,
  AudioLines,
  Microchip,
  ScanLine,
  Waypoints,
} from 'lucide-react'
import { plotNames, type ControlsProps, type Plot, type Capture, type Section } from './state'
import { IconButton, Select, fmt } from './fields'
import { Scope } from './Scope'
import { pens, type History } from './plots'
import { colors, traceNames, traces, type Trace } from '../dsp/analysis'
import { Payload } from './Payload'

export const layouts = ['Analyzer', '2 × 2', '3 × 2', 'Split', 'Single']
const initialSlots: Plot[] = [
  'Spectrum',
  'Waterfall',
  'Constellation',
  'Cancellation convergence',
  'Payload recovery',
  'Waveform',
]
interface Props extends ControlsProps {
  epoch: number
  history: History
  layout: string
  expanded: number
  expand: (i: number) => void
}
function Pipeline({ p, data }: { p: Props; data: Capture }) {
  const [trace, setTrace] = useState<Trace>('recovered')
  const c = data.config,
    pre = c.cancel.stage === 'Pre-ADC'
  const refUsed = !['None', 'Oracle', 'Bandpass', 'Bandstop', 'Notch'].includes(c.cancel.method)
  const nodes: [Section, string, Trace, typeof Activity, boolean][] = [
    ['Communication signal', c.signal.modulation, 'tx', Activity, true],
    ['Interference sources', 'Sources', 'interference', Radio, c.sources.some((s) => s.enabled)],
    ['Propagation channel', 'Channel', 'composite', Waypoints, true],
    ['Receiver', 'RX', pre ? 'recovered' : 'received', Microchip, true],
    [
      'Reference',
      'Reference',
      'reference',
      ScanLine,
      refUsed && c.sources.some((s) => s.supplied && s.enabled),
    ],
    ['Cancellation', c.cancel.method, 'cancelled', AudioLines, c.cancel.method !== 'None'],
  ]
  function node(i: number, col: number, row: number) {
    const [section, title, k, Icon, on] = nodes[i]
    return (
      <button
        className={on ? 'lit' : ''}
        style={{
          color: on ? colors[k] : undefined,
          gridColumn: col,
          gridRow: row,
          borderColor: trace === k ? colors[k] : undefined,
        }}
        onClick={() => {
          setTrace(k)
          p.show(section)
        }}
        title={section + ' · ' + traceNames[k]}
      >
        <Icon size={13} />
        {title}
      </button>
    )
  }
  return (
    <div className="pipeline">
      <div className="branches">
        {node(0, 1, 1)}
        {node(1, 1, 3)}
        {node(2, 3, 2)}
        {node(pre ? 5 : 3, 5, 2)}
        {node(pre ? 3 : 5, 7, 2)}
        {node(4, pre ? 3 : 5, 4)}
        <span style={{ gridColumn: 2, gridRow: 1 }}>↘</span>
        <span style={{ gridColumn: 2, gridRow: 3 }}>↗</span>
        <span style={{ gridColumn: 4, gridRow: 2 }}>→</span>
        <span style={{ gridColumn: 6, gridRow: 2 }}>→</span>
        {refUsed && <span style={{ gridColumn: pre ? 4 : 6, gridRow: 3 }}>↗</span>}
      </div>
      <small style={{ color: colors[trace] }}>{traceNames[trace]} · I</small>
      <Scope
        data={data}
        name="Waveform"
        plots={{ ...p.plots, waveMode: 'I', traces: [trace], isolated: true }}
        history={p.history}
      />
    </div>
  )
}
function Panel({ p, index, name, swap }: { p: Props; index: number; name: Plot; swap: (v: Plot) => void }) {
  const [held, hold] = useState<Capture>()
  const data = held ?? p.data
  const max = p.expanded === index,
    { plots: v, setPlots: patch } = p
  const menu = (
    <span className="panelName">
      {name}
      <ChevronDown size={13} />
      <select
        aria-label={'Panel ' + (index + 1)}
        value={name}
        onChange={(e) => {
          swap(e.target.value as Plot)
          hold(undefined)
        }}
      >
        {plotNames.map((k) => (
          <option
            disabled={!!p.data?.result.tx.audio && ['Constellation', 'Eye diagram'].includes(k)}
            key={k}
          >
            {k}
          </option>
        ))}
      </select>
    </span>
  )
  const m = data?.result.metrics
  const paired = name === 'Constellation' || name === 'Eye diagram'
  function content(d: Capture) {
    if (name === 'Payload recovery') return <Payload key={d.config.signal.payload} data={d} />
    if (name === 'Signal path') return <Pipeline p={p} data={d} />
    if (paired)
      return (
        <div className="paired">
          {[0, 1].map((i) => (
            <div key={i}>
              <div className="pairLabel" style={{ color: i ? colors.recovered : colors.received }}>
                <i className="dot" />
                {i ? 'After' : 'Before'}
                {name === 'Constellation' && <code>EVM {fmt(i ? m!.evm : m!.evmBefore, 1)}%</code>}
              </div>
              <Scope data={d} plots={v} history={p.history} name={name} sub={i} />
            </div>
          ))}
        </div>
      )
    return (
      <>
        {(name === 'Spectrum' || name === 'Waveform') && (
          <div className="legend">
            {pens(d, v)
              .filter(
                (l) =>
                  ['received', 'clean', 'interference', 'recovered'].includes(l.key) ||
                  l.enabled ||
                  l.key.startsWith('J'),
              )
              .map((l) => (
                <button
                  key={l.key}
                  className={l.enabled ? '' : 'dimmed'}
                  aria-pressed={l.enabled}
                  title={'Toggle ' + l.name}
                  onClick={() => {
                    if (
                      l.key.startsWith('J') ||
                      (l.key === 'interference' && d.config.sources.filter((x) => x.enabled).length === 1)
                    ) {
                      p.change((c) => {
                        const src = c.sources.find((x) =>
                          l.key === 'interference' ? x.enabled : 'J' + x.id === l.key,
                        )
                        if (src) src.visible = !l.enabled
                      })
                      if (l.key === 'interference' && !v.traces.includes('interference'))
                        patch({ traces: [...v.traces, 'interference'] })
                    } else
                      patch({
                        traces: l.enabled
                          ? v.traces.filter((t) => t !== l.key)
                          : [...v.traces, l.key as Trace],
                      })
                  }}
                >
                  <i style={{ background: l.color }} />
                  {l.name}
                </button>
              ))}
          </div>
        )}
        {name === 'BER & EVM history' && (
          <div className="legend">
            <span style={{ color: colors.interference }}>BER</span>
            <span style={{ color: colors.recovered }}>EVM</span>
          </div>
        )}
        {name === 'Impulse response' && (
          <div className="legend">
            <span style={{ color: colors.interference }}>Actual · t = 0</span>
            <span style={{ color: colors.estimated }}>Estimated</span>
          </div>
        )}
        {name === 'ADC histogram' && (
          <div className="legend">
            Peak {fmt(m!.utilization, 1)}% · Clipped {fmt(m!.clipped)}% · Quant. {fmt(m!.quantization, 1)} dB
          </div>
        )}
        <Scope data={d} name={name} plots={v} history={p.history} />
      </>
    )
  }
  return (
    <div
      className={'panel ' + (max ? 'maxed' : '')}
      style={p.expanded !== -1 && !max ? { display: 'none' } : undefined}
    >
      <div className="panelBar">
        {menu}
        <span className="grow" />
        {name === 'Spectrum' && data && (
          <button className="subInfo" onClick={() => p.show('Visualization')}>
            {data.analysis.size} FFT · {data.settings.window}
          </button>
        )}
        {name === 'Waterfall' && (
          <>
            <Select
              title="Waterfall input"
              options={traces}
              value={held?.settings.waterfall ?? v.analysis.waterfall}
              names={traces.map((k) => traceNames[k])}
              onChange={(k) => {
                hold(undefined)
                patch({ analysis: { ...v.analysis, waterfall: k } })
              }}
            />
            <IconButton
              tip={held ? 'Release waterfall' : 'Freeze waterfall'}
              active={!!held}
              click={() => hold(held ? undefined : data)}
            >
              <Snowflake size={14} />
            </IconButton>
          </>
        )}
        {name === 'Waveform' && (
          <Select
            options={['I', 'Q', 'Magnitude', 'Phase']}
            value={v.waveMode}
            onChange={(s) => patch({ waveMode: s })}
          />
        )}
        {name === 'Cancellation convergence' && (
          <Select
            options={['Depth', 'Residual', 'Error']}
            value={v.convergence}
            onChange={(s) => patch({ convergence: s })}
          />
        )}
        {name === 'Impulse response' && (
          <Select
            options={['Magnitude', 'Phase']}
            value={v.impulse}
            onChange={(s) => patch({ impulse: s })}
          />
        )}
        {name !== 'Payload recovery' && name !== 'Signal path' && (
          <IconButton tip="Plot settings" click={() => p.show('Visualization')}>
            <Settings2 size={14} />
          </IconButton>
        )}
        <IconButton tip={max ? 'Restore panel' : 'Maximize ' + name} click={() => p.expand(max ? -1 : index)}>
          {max ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </IconButton>
      </div>
      {data && content(data)}
    </div>
  )
}
function Drag({ vertical, move }: { vertical?: boolean; move: (t: number) => void }) {
  function down(e: PointerEvent<HTMLDivElement>) {
    e.preventDefault()
    const b = (
      vertical ? e.currentTarget.closest('.grid')! : e.currentTarget.parentElement!
    ).getBoundingClientRect()
    const update = (e: globalThis.PointerEvent) =>
      move(vertical ? (e.clientX - b.x) / b.width : (e.clientY - b.y) / b.height)
    const end = () => {
      window.removeEventListener('pointermove', update)
      window.removeEventListener('pointerup', end)
    }
    window.addEventListener('pointermove', update)
    window.addEventListener('pointerup', end)
  }
  return <div className={'drag ' + (vertical ? 'vertical' : '')} onPointerDown={down} role="separator" />
}
export function Workspace(p: Props) {
  const [slots, setSlots] = useState(initialSlots)
  const [tri, resizeTri] = useState([0, 1 / 3, 2 / 3, 1]),
    [ratio, setRatio] = useState(0.56),
    [rows, resize] = useState([[0.53], [0.385, 0.715], [0.5]])
  const cols = [
    [0, 1],
    [2, 3, 4],
  ] as number[][]
  const grid =
    p.layout === '2 × 2'
      ? [
          [0, 1],
          [2, 3],
        ]
      : p.layout === '3 × 2'
        ? [
            [0, 1],
            [2, 3],
            [4, 5],
          ]
        : p.layout === 'Split'
          ? [[0], [2]]
          : p.layout === 'Single'
            ? [[0]]
            : cols
  const panel = (i: number) => (
    <Panel
      key={i + '-' + p.epoch}
      p={p}
      index={i}
      name={p.data?.result.tx.audio && slots[i] === 'Constellation' ? 'Waveform' : slots[i]}
      swap={(v) => setSlots(slots.map((s, j) => (j === i ? v : s)))}
    />
  )
  return (
    <div className={p.expanded === -1 ? 'grid' : 'grid focusGrid'}>
      {grid.map((col, i) => {
        const cuts =
          col.length === 3
            ? [
                Math.min(0.64, rows[i][0]),
                Math.min(0.84, Math.max(rows[i][1], Math.min(0.64, rows[i][0]) + 0.17)),
              ]
            : [rows[i][0]]
        const edges = [0, ...cuts.slice(0, col.length - 1), 1]
        return (
          <div className="columnWrap" key={i} style={{ display: 'contents' }}>
            {i > 0 && (
              <Drag
                vertical
                move={(t) =>
                  grid.length === 3
                    ? resizeTri((old) =>
                        old.map((v, k) =>
                          k === i ? Math.max(old[i - 1] + 0.21, Math.min(old[i + 1] - 0.21, t)) : v,
                        ),
                      )
                    : setRatio(Math.max(0.3, Math.min(0.7, t)))
                }
              />
            )}
            <div
              className="plotColumn"
              style={{
                flex:
                  grid.length === 3
                    ? tri[i + 1] - tri[i]
                    : grid.length === 1
                      ? 1
                      : i === 0
                        ? ratio
                        : 1 - ratio,
                gridTemplateRows: col.map((_, j) => edges[j + 1] - edges[j] + 'fr').join(' 7px '),
              }}
            >
              {col.flatMap((idx, j) =>
                j === 0
                  ? [panel(idx)]
                  : [
                      <Drag
                        key={'drag' + idx}
                        move={(t) =>
                          resize((prev) =>
                            prev.map((r, k) =>
                              k === i
                                ? r.map((v, b) =>
                                    b === j - 1
                                      ? Math.min(edges[j + 1] - 0.16, Math.max(edges[j - 1] + 0.16, t))
                                      : v,
                                  )
                                : r,
                            ),
                          )
                        }
                      />,
                      panel(idx),
                    ],
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
