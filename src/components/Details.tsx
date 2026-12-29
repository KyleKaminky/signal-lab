import { type Metrics } from '../model'
import { useState } from 'react'
import { BookOpen, Download, X } from 'lucide-react'
import { type Section, type ControlsProps, type Drawer, type Capture } from './state'
import { SectionFields } from './Controls'
import { fmt, berText, IconButton, Select } from './fields'
import { type Trace, traces, samples, traceNames } from '../dsp/analysis'

export function download(name: string, content: Blob | string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    typeof content === 'string' ? new Blob([content], { type: 'application/json' }) : content,
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
function ExportIQ({ data }: { data: Capture }) {
  const [key, select] = useState<Trace>('recovered')
  const base = 'signal-lab-' + key + '-' + data.config.seed
  const meta = {
    global: {
      'core:datatype': 'cf32_le',
      'core:version': '1.0.0',
      'core:sample_rate': data.config.fs,
      'core:description':
        'Synthetic baseband · ' +
        traceNames[key] +
        ' · ' +
        data.config.signal.modulation +
        ' · seed ' +
        data.config.seed,
      'core:recorder': 'Signal Lab',
    },
    captures: [{ 'core:sample_start': 0, 'core:frequency': 0 }],
    annotations: [],
  }
  function binary() {
    const x = samples(data.result, key)
    const bytes = new ArrayBuffer(x.length * 4),
      view = new DataView(bytes)
    for (let i = 0; i < x.length; i++) view.setFloat32(i * 4, x[i], true)
    download(base + '.sigmf-data', new Blob([bytes]))
  }
  return (
    <>
      <Select
        title="IQ samples"
        options={traces}
        value={key}
        names={traces.map((k) => traceNames[k])}
        onChange={select}
      />
      <h4>{data.config.n.toLocaleString()} IQ pairs · cf32_le</h4>
      <div className="fileActions">
        <button onClick={binary}>
          <Download size={14} /> IQ samples · .sigmf-data
        </button>
        <button onClick={() => download(base + '.sigmf-meta', JSON.stringify(meta, null, 2))}>
          <Download size={14} /> Metadata · .sigmf-meta
        </button>
        <button onClick={() => download(base + '.json', JSON.stringify(data.config, null, 2))}>
          <Download size={14} /> Capture settings · .json
        </button>
      </div>
      <div className="note">
        Save both SigMF files together. I and Q alternate, starting with I. The frequency origin is complex
        baseband DC.
      </div>
    </>
  )
}
const measures: [keyof Metrics, string, string][] = [
  ['signal', 'Signal power', 'dB'],
  ['interference', 'Interference power', 'dB'],
  ['noise', 'Noise power', 'dB'],
  ['snr', 'SNR', 'dB'],
  ['sir', 'SIR', 'dB'],
  ['jsr', 'JSR', 'dB'],
  ['sinr', 'SINR', 'dB'],
  ['berBefore', 'BER before', ''],
  ['ber', 'BER after', ''],
  ['evmBefore', 'EVM before', '%'],
  ['evm', 'EVM after', '%'],
  ['depth', 'Cancellation depth', 'dB'],
  ['residual', 'Residual power', 'dB'],
  ['distortion', 'Desired distortion', 'dB'],
  ['channelError', 'Tap estimate NMSE', 'dB'],
  ['convergence', 'Convergence', 'ms'],
  ['quantization', 'Granular noise', 'dB'],
  ['correlation', 'Reference correlation', ''],
  ['clipped', 'Clipped samples', '%'],
  ['utilization', 'ADC peak', '%'],
  ['processing', 'DSP time', 'ms'],
]
function Measurements({ data }: { data: Capture }) {
  const m = data.result.metrics
  return (
    <>
      {data.result.warnings.map((s) => (
        <div key={s} className="note warning">
          {s}
        </div>
      ))}
      <h4>Simulation truth</h4>
      {measures.map(([key, label, unit]) => (
        <div key={key}>
          {key === 'correlation' && <h4>Receiver & runtime</h4>}
          <div className="field">
            <span>{label}</span>
            <code>
              {key.startsWith('ber') ? berText(m[key]) : fmt(m[key], 3)} {Number.isNaN(m[key]) ? '' : unit}
            </code>
          </div>
        </div>
      ))}
      <div className="note">
        Powers use 1 unit² as the 0 dB reference. An em dash indicates an undefined measurement. Full-scale
        and overload are known from the modeled ADC.
      </div>
    </>
  )
}
function Guide() {
  const items = [
    [
      'Capture controls',
      'Play advances independent bursts at up to four per second at 1×. Each step increments the displayed master seed. Source sequence seeds stay fixed. Reset returns to the starting seed and clears history. Duration rounds to whole samples (1,024–262,144).',
    ],
    [
      'Scope controls',
      'Select a panel title to switch views. Drag dividers to resize. Scroll over frequency, time and correlation plots to zoom, drag to pan and double-click to reset. Click to pin a cursor. Shift-click places up to four spectrum markers. The snowflake holds a waterfall capture. Each panel can be maximized.',
    ],
    [
      'Signal model',
      'r = hₛ ∗ s + ∑ hⱼ ∗ j + w. Complex IQ uses unit-reference mean square power, P = Σ|x|² / N. JSR is set at each transmitter. Reported JSR includes channel gain and time gating. SNR is defined per complex sample. For uncoded linear PSK, Eᵦ/N₀ = SNR × samples per symbol / bits per symbol in linear units.',
    ],
    [
      'Synchronization',
      'Carrier, timebase, transmitter scaling and desired direct-path gain, delay, phase and frequency are known. Echoes and random fading are not equalized. Only whole aligned symbols enter BER and RMS EVM. EVM = 100 √(Σ|z − a|² / Σ|a|²). Analog captures show recovered audio instead of bit decisions.',
    ],
    [
      'Reference paths',
      'Direct uses the synthesized transmitter. Exact channel regenerates the modeled path. Omit echoes keeps only the direct path. Independent uses separate channel settings. Reference RX uses this independent path and FIR fitting. Supply switches select which sources enter the reference.',
    ],
    [
      'Estimators',
      'Known subtracts the reference unchanged. Scalar fits one complex weight. Least squares solves regularized normal equations over the training interval. LMS updates weights along the instantaneous error gradient. NLMS normalizes by regressor energy. RLS updates an inverse correlation estimate with exponential forgetting. Adaptive filters start at zero each burst.',
    ],
    [
      'Residual & depth',
      'The validation residual is the interference contribution minus the estimate. Leakage from desired signal or noise is included. Depth is 10 log₁₀(Pⱼ / Pᵣ) plus a penalty for coherent desired-signal loss. Convergence requires three successive windows at or above 10 dB. The error trace shows output power at the canceller.',
    ],
    [
      'ADC & oracle',
      'Pre-ADC cancellation is an idealized subtraction ahead of all receiver impairments. Post-ADC operates on input-referred digitized samples. Quantization or compression breaks additive decomposition. Paired simulations hold gain fixed to measure incremental effects. Even the oracle cannot reverse clipping.',
    ],
    [
      'Spectrum & waterfall',
      'Two-sided power density uses |FFT(w·x)|² / (Fₛ Σw²), referenced to unit power per Hz. Periodograms are averaged in linear units. The waterfall shows window centers from one burst. Display range can be fixed across captures. Constellations use separate scales and white ideal points. Red payload values differ from the transmitter.',
    ],
    [
      'Experiments',
      'Trials pair the same seed and source realization across methods. Use sweeps to compare cancellation stages, mismatch, ADC resolution or channel conditions. The workspace footer always refers to the last workspace capture. The project docs directory contains full equations, tolerances and validation results.',
    ],
  ]
  return (
    <div className="guide">
      {items.map(([title, body], i) => (
        <details open={i < 2} key={title}>
          <summary>{title}</summary>
          <p>{body}</p>
        </details>
      ))}
    </div>
  )
}
export function Details(p: ControlsProps & { drawer: Drawer }) {
  if (!p.drawer) return null
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) p.show(null)
      }}
    >
      <aside role="dialog" aria-label={p.drawer} className="details">
        <div className="detailsHead">
          {p.drawer}
          <span className="grow" />
          {p.drawer !== 'Documentation' && (
            <IconButton tip="Documentation" click={() => p.show('Documentation')}>
              <BookOpen size={16} />
            </IconButton>
          )}
          <IconButton tip="Close" click={() => p.show(null)}>
            <X size={17} />
          </IconButton>
        </div>
        <div className="detailBody">
          {p.drawer === 'Export IQ' && p.data ? (
            <ExportIQ data={p.data} />
          ) : p.drawer === 'Documentation' ? (
            <Guide />
          ) : p.drawer === 'Measurements' && p.data ? (
            <Measurements data={p.data} />
          ) : (
            <SectionFields {...p} full section={p.drawer as Section} />
          )}
        </div>
      </aside>
    </div>
  )
}
