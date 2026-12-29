import { useState } from 'react'
import {
  Activity,
  RadioTower,
  Waypoints,
  AudioLines,
  SlidersHorizontal,
  Monitor,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  PanelLeftClose,
  Microchip,
  Settings2,
  ScanLine,
} from 'lucide-react'
import { type Config, type Channel, type Source, modulations, payloads, sources, algorithms } from '../model'
import { channel, channelNames, source } from '../simulation/presets'
import { traceNames, traces, windows } from '../dsp/analysis'
import { Field, IconButton, Num, Select, Toggle, fmt, short } from './fields'
import { type ControlsProps, type Section, sections } from './state'
const sourceNames = [
  'Pseudorandom',
  'CW tone',
  'Multitone',
  'White Gaussian',
  'Band-limited noise',
  'Noise loop',
  'Linear chirp',
  'Pulsed noise',
  'Impulsive',
  'Co-channel',
  'Adjacent channel',
  'Wandering tone',
  'Colored noise',
]
const algorithmNames = [
  'None',
  'Perfect oracle',
  'Known waveform',
  'Complex scalar',
  'Least squares FIR',
  'LMS',
  'NLMS',
  'RLS',
  'Bandpass',
  'Bandstop',
  'Notch',
  'Reference RX',
]
const adc = [0, 4, 8, 12, 14, 16]
const icons = [Activity, RadioTower, Waypoints, Microchip, AudioLines, ScanLine, Monitor]
const hues = [
  'var(--green)',
  'var(--orange)',
  '#a1afc1',
  'var(--blue)',
  'var(--cyan)',
  'var(--yellow)',
  '#a1afc1',
]
const channelLabel = (h: Channel) =>
  channelNames.find((_, i) => JSON.stringify(channel(i)) === JSON.stringify(h)) ?? 'Custom'
const listLabels = (c: Config) =>
  c.sources.map((s) => 'J' + s.id + ' · ' + sourceNames[sources.indexOf(s.kind)])
function fields<T extends object>(obj: T, set: (fn: (d: T) => void) => void) {
  const assign = (key: keyof T, value: unknown) =>
    set((d) => {
      Object.assign(d, { [key]: value })
    })
  const num = (
    key: keyof T,
    label: string,
    unit = '',
    min = -1e7,
    max = 1e7,
    step?: number,
    tip?: string,
    scale = 1,
  ) => (
    <Field name={label} tip={tip}>
      <Num
        title={label}
        value={Number(obj[key]) / scale}
        unit={unit}
        min={min}
        max={max}
        step={step}
        digits={9}
        onChange={(v) => assign(key, v * scale)}
      />
    </Field>
  )
  const sel = (
    key: keyof T,
    label: string,
    opts: readonly (string | number)[],
    names?: readonly string[],
    tip?: string,
  ) => (
    <Field name={label} tip={tip}>
      <Select
        title={label}
        options={opts}
        names={names}
        value={obj[key] as string | number}
        onChange={(v) => assign(key, v)}
      />
    </Field>
  )
  const flag = (key: keyof T, label: string, tip?: string) => (
    <Field name={label} tip={tip}>
      <Toggle title={label} value={Boolean(obj[key])} onChange={(v) => assign(key, v)} />
    </Field>
  )
  const text = (key: keyof T, label: string, binary = false) => (
    <Field name={label}>
      <input
        className="textField"
        maxLength={32768}
        aria-label={label}
        value={String(obj[key])}
        onChange={(e) => assign(key, binary ? e.target.value.replace(/[^01]/g, '') : e.target.value)}
      />
    </Field>
  )
  return { num, sel, flag, text, assign }
}
export function Sidebar(p: ControlsProps & { collapse: () => void }) {
  const [open, setOpen] = useState<number[]>([0, 1, 4])
  return (
    <aside className="sidebar">
      <div className="sideTop">
        <SlidersHorizontal size={15} />
        Configuration
        <IconButton tip="Collapse configuration" click={p.collapse}>
          <PanelLeftClose size={15} />
        </IconButton>
      </div>
      <div className="sideScroll">
        {sections.map((section, i) => {
          const Icon = icons[i],
            expanded = open.includes(i)
          return (
            <section key={section}>
              <div className={'sectionHead ' + (expanded ? 'opened' : '')}>
                <button
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? open.filter((v) => v !== i) : [...open, i])}
                >
                  <Icon size={16} color={hues[i]} />
                  {section}
                  {i === 1 && <small>{p.c.sources.filter((s) => s.enabled).length}</small>}
                  {expanded ? <ChevronDown /> : <ChevronRight />}
                </button>
                <IconButton tip={section + ' settings'} click={() => p.show(section)}>
                  <Settings2 size={14} />
                </IconButton>
              </div>
              {expanded && (
                <div className="sectionBody">
                  <SectionFields {...p} section={section} />
                </div>
              )}
            </section>
          )
        })}
      </div>
    </aside>
  )
}
function Path({ h, set }: { h: Channel; set: (fn: (h: Channel) => void) => void }) {
  const { num, sel } = fields(h, set)
  const choice = channelLabel(h)
  const [distance, setDistance] = useState(1),
    [carrier, setCarrier] = useState(915)
  return (
    <>
      <Field name="Channel preset">
        <Select
          value={choice}
          options={choice === 'Custom' ? [...channelNames, 'Custom'] : channelNames}
          onChange={(v) => set((d) => Object.assign(d, channel(channelNames.indexOf(v))))}
        />
      </Field>
      {num('loss', 'Path loss', 'dB', 0, 250)}
      <details>
        <summary>Free-space path loss</summary>
        <Field name="Distance">
          <Num value={distance} onChange={setDistance} min={0.001} unit="m" />
        </Field>
        <Field name="RF frequency">
          <Num value={carrier} onChange={setCarrier} min={0.001} unit="MHz" />
        </Field>
        <button
          className="smallBtn"
          onClick={() =>
            set(
              (d) =>
                (d.loss = Math.min(
                  250,
                  Math.max(0, 20 * Math.log10((4 * Math.PI * distance * carrier) / 299.792458)),
                )),
            )
          }
        >
          Apply free-space loss
        </button>
      </details>
      {num('delay', 'Delay', 'samp', 0, 262144, undefined, 'Integer or fractional offset')}
      {num('phase', 'Phase', '°', -360, 360)}
      {num('offset', 'Carrier offset', 'Hz')}
      {num('doppler', 'Doppler', 'Hz')}
      {sel('fading', 'Fading', ['None', 'Rayleigh', 'Rician'])}
      {h.fading !== 'None' && num('rate', 'Fading rate', 'Hz', 0)}
      {h.fading === 'Rician' && num('k', 'K factor', 'dB', -60, 60)}
      {num('phaseNoise', 'Phase noise', '° RMS', 0, 180, undefined, 'Random walk step per sample')}
      <h4>
        Additional paths{' '}
        <IconButton
          tip="Add path"
          disabled={h.taps.length >= 16}
          click={() => set((d) => d.taps.push({ delay: 2, gain: -6, phase: 0, doppler: 0 }))}
        >
          <Plus size={16} />
        </IconButton>
      </h4>
      {h.taps.length > 0 && (
        <>
          <div className="tapRow">
            <span>Samples</span>
            <span>Gain dB</span>
            <span>Phase °</span>
            <span>Shift Hz</span>
          </div>
          {h.taps.map((tap, i) => (
            <div className="tapRow" key={i}>
              {(['delay', 'gain', 'phase', 'doppler'] as const).map((k) => (
                <Num
                  title={'Tap ' + (i + 1) + ' ' + k}
                  key={k}
                  value={tap[k]}
                  min={k === 'delay' ? 0 : k === 'gain' ? -120 : -1e7}
                  max={k === 'gain' ? 120 : k === 'delay' ? 262144 : 1e7}
                  onChange={(v) => set((d) => (d.taps[i][k] = v))}
                />
              ))}
              <IconButton tip="Remove tap" click={() => set((d) => d.taps.splice(i, 1))}>
                <Trash2 size={14} />
              </IconButton>
            </div>
          ))}
        </>
      )}
    </>
  )
}
function SourceFields({ s, p, full }: { s: Source; p: ControlsProps; full: boolean }) {
  const { change, c } = p
  const update = (fn: (s: Source) => void) => change((d) => fn(d.sources.find((x) => x.id === s.id)!))
  const { num, sel, flag, text } = fields(s, update)
  const kind = s.kind
  return (
    <>
      <div className="sourceLine">
        <Toggle
          title={'Enable J' + s.id}
          value={s.enabled}
          onChange={(v) => update((d) => (d.enabled = v))}
        />
        <Select
          title={'Interference J' + s.id}
          value={s.kind}
          options={sources}
          names={sourceNames}
          onChange={(v) =>
            update((d) => {
              d.kind = v
              if (v === 'Adjacent' || v === 'Co-channel') {
                d.bandwidth = (1.35 * c.fs) / c.signal.sps
                d.offset = c.signal.offset + (v === 'Adjacent' ? d.bandwidth : 0)
              }
            })
          }
        />
        <IconButton
          tip={s.visible ? 'Hide source trace' : 'Show source trace'}
          active={s.visible}
          click={() => update((d) => (d.visible = !s.visible))}
        >
          {s.visible ? <Eye size={15} /> : <EyeOff size={15} />}
        </IconButton>
        <IconButton
          tip="Remove source"
          click={() => change((d) => (d.sources = d.sources.filter((x) => x.id !== s.id)))}
        >
          <Trash2 size={14} />
        </IconButton>
      </div>
      {s.enabled && (
        <>
          <Field name="JSR" tip="Jammer power relative to desired TX power, before paths and gating">
            <div className="sliderBox">
              <input
                aria-label="JSR slider"
                type="range"
                min={-80}
                max={80}
                value={s.jsr}
                onChange={(e) => update((d) => (d.jsr = +e.target.value))}
              />
              <Num
                title="JSR"
                value={s.jsr}
                min={-80}
                max={80}
                unit="dB"
                onChange={(v) => update((d) => (d.jsr = v))}
              />
            </div>
          </Field>
          {full && (
            <Field name="Source power">
              <Num
                value={c.signal.power + s.jsr}
                onChange={(v) => update((d) => (d.jsr = v - c.signal.power))}
                min={c.signal.power - 80}
                max={c.signal.power + 80}
                unit="dB"
              />
            </Field>
          )}
          {num('offset', 'Offset', 'kHz', -c.fs / 2000, c.fs / 2000, undefined, 'Baseband frequency', 1000)}
          {full && (
            <>
              {num('phase', 'Initial phase', '°', -360, 360)}
              {['Band-limited', 'Colored', 'Multitone', 'Adjacent', 'Co-channel'].includes(kind) &&
                num(
                  'bandwidth',
                  'Bandwidth',
                  'kHz',
                  0.001,
                  c.fs / 1000,
                  undefined,
                  'Nominal bandwidth',
                  1000,
                )}
              {['Chirp', 'Wandering'].includes(kind) &&
                num('sweep', 'Sweep width', 'kHz', 0, c.fs / 1000, undefined, undefined, 1000)}
              {['Chirp', 'Wandering'].includes(kind) && num('period', 'Period', 'ms', 0.001)}
              {kind === 'PN' && (
                <>
                  {sel('sequence', 'Sequence', ['PRNG', 'MLS', 'Gold', 'Pattern'])}
                  {s.sequence === 'Pattern' && text('pattern', 'Binary sequence', true)}
                  {flag('repeat', 'Repeat sequence')}
                </>
              )}
              {(kind === 'Recording' ||
                (kind === 'PN' && (s.repeat || s.sequence === 'MLS' || s.sequence === 'Gold'))) &&
                num('length', 'Sequence length', kind === 'PN' ? 'chips' : 'samp', 1, 131071, 1)}
              {kind === 'PN' &&
                num('chipRate', 'Chip rate', 'k/s', 0.001, c.fs / 1000, undefined, undefined, 1000)}
              {!(kind === 'PN' && s.sequence === 'Pattern') &&
                !['CW', 'Chirp', 'Wandering'].includes(kind) &&
                num('seed', 'Sequence seed', '', 0, 4294967295, 1)}
              {num('start', 'Start', 'ms', 0)}
              {num('duration', 'Duration', 'ms', 0, 1e7, undefined, 'Zero extends to the end of the capture')}
              {['Pulsed', 'Impulse'].includes(kind) && num('duty', 'Duty cycle', '%', 0, 100)}
              {kind === 'Pulsed' && num('pri', 'Pulse interval', 'ms', 0.0001)}
              {flag('supplied', 'Supply reference', 'Include this source in the reference receiver')}
              <details>
                <summary>
                  Propagation · J{s.id} / {channelLabel(s.channel)}
                </summary>
                <Path h={s.channel} set={(fn) => update((d) => fn(d.channel))} />
              </details>
            </>
          )}
        </>
      )}
    </>
  )
}
function ReferenceTable({ c }: { c: Config }) {
  const r = c.ref
  return (
    <>
      {c.sources
        .filter((s) => s.enabled && s.supplied)
        .map((s) => {
          const h = s.channel,
            g =
              c.cancel.method === 'Reference RX' || r.model === 'Custom'
                ? r.channel
                : r.model === 'Direct'
                  ? channel()
                  : h
          const rows = [
            ['Seed', s.seed, s.seed + r.seedError],
            ['Start · chip', 0, r.position],
            ['Delay · samp', h.delay, g.delay + r.timing],
            ['Clock · ppm', 0, r.ppm],
            ['Power · dB', c.signal.power + s.jsr - h.loss, c.signal.power + s.jsr - g.loss + r.gain],
            ['Phase · °', s.phase + h.phase, s.phase + g.phase + r.phase],
            ['Offset · Hz', s.offset + h.offset + h.doppler, s.offset + g.offset + g.doppler + r.offset],
            [
              'Extra paths',
              h.taps.length,
              r.model === 'Omit taps' && c.cancel.method !== 'Reference RX' ? 0 : g.taps.length,
            ],
          ]
          return (
            <table className="referenceTable" key={s.id}>
              <thead>
                <tr>
                  <th>J{s.id} · Direct path</th>
                  <th>Actual</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, a, b]) => (
                  <tr key={label}>
                    <td>{label}</td>
                    <td>{short(+a)}</td>
                    <td style={{ color: a === b ? 'var(--text)' : 'var(--yellow)' }}>{short(+b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        })}
    </>
  )
}
export function SectionFields(p: ControlsProps & { section: Section; full?: boolean }) {
  const { c, change, full, section, show, plots, setPlots } = p
  const detail = (name = 'More settings') => (
    <button className="link" onClick={() => show(section)}>
      {name}
      <ChevronRight size={13} />
    </button>
  )
  const current = c.sources.find((s) => s.id === p.selected) ?? c.sources[0]
  const pick = current && (
    <Field name="Source">
      <Select
        title="Source"
        value={current.id}
        options={c.sources.map((s) => s.id)}
        names={listLabels(c)}
        onChange={p.choose}
      />
    </Field>
  )
  if (section === sections[0]) {
    const s = c.signal,
      m = s.modulation,
      analog = ['FM', 'AM', 'SSB'].includes(m),
      tones = ['Tone', 'Multitone']
    const { num, sel, text } = fields(s, (fn) => change((d) => fn(d.signal)))
    const spread = m === 'DSSS' ? s.spreading : 1
    return (
      <>
        <Field name="Modulation">
          <Select
            title="Modulation"
            options={modulations}
            value={m}
            onChange={(v) =>
              change((d) => {
                d.signal.modulation = v
                if (['AM', 'FM', 'SSB'].includes(v) && !tones.includes(s.payload)) d.signal.payload = 'Tone'
              })
            }
          />
        </Field>
        {!analog && m !== 'OFDM' && (
          <Field name="Symbol rate" tip="Rounded to an integer number of samples per symbol or chip">
            <Num
              title="Symbol rate"
              value={c.fs / s.sps / spread / 1000}
              unit="kBd"
              digits={3}
              min={0.00001}
              onChange={(v) =>
                change(
                  (d) => (d.signal.sps = Math.min(64, Math.max(2, Math.round(c.fs / 1000 / spread / v)))),
                )
              }
            />
          </Field>
        )}
        {num('power', 'Signal power', 'dB', -120, 60, undefined, 'Mean complex power relative to 1')}
        {sel(
          'payload',
          'Payload',
          analog ? tones : payloads,
          analog
            ? undefined
            : ['Random bits', 'ASCII text', 'Bit pattern', 'Tone', 'Multitone', 'Test image'],
        )}
        {s.payload === 'ASCII' && text('text', 'ASCII')}
        {s.payload === 'Pattern' && text('pattern', 'Pattern', true)}
        {tones.includes(s.payload) &&
          num(
            'tone',
            'Tone',
            'Hz',
            1,
            Math.floor((analog ? c.fs : 8000) / (s.payload === 'Multitone' ? 4.5 : 2) - 1),
          )}
        {full ? (
          <>
            {!analog &&
              num(
                'length',
                'Payload length',
                'bits',
                1,
                1048576,
                1,
                'Short payloads repeat across the capture',
              )}
            {num('offset', 'Carrier offset', 'kHz', -c.fs / 2000, c.fs / 2000, undefined, undefined, 1000)}
            {num('phase', 'Carrier phase', '°', -360, 360)}
            {!analog &&
              m !== 'OFDM' &&
              num('sps', m === 'DSSS' ? 'Samples / chip' : 'Samples / symbol', '', 2, 64, 1)}
            {['BFSK', 'GFSK', 'FM'].includes(m) && num('deviation', 'Deviation', 'Hz', 1, c.fs / 2 - 1)}
            {m === 'AM' && num('index', 'Modulation index', '', 0, 1)}
            {!analog && !['OFDM', 'BFSK', 'GFSK'].includes(m) && (
              <>
                {sel('pulse', 'Pulse shaping', ['Rectangular', 'RRC'])}
                {s.pulse === 'RRC' && num('rolloff', 'Roll-off', '', 0, 1)}
              </>
            )}
            {m === 'OFDM' && (
              <>
                <Field name="Subcarriers">
                  <Select
                    options={[8, 16, 32, 64, 128, 256, 512, 1024]}
                    value={s.subcarriers}
                    onChange={(v) =>
                      change((d) => {
                        d.signal.subcarriers = v
                        d.signal.prefix = Math.min(v, s.prefix)
                      })
                    }
                  />
                </Field>
                {num('prefix', 'Cyclic prefix', 'samp', 0, s.subcarriers, 1)}
              </>
            )}
            {m === 'DSSS' && num('spreading', 'Spreading factor', '', 2, 256, 1)}
          </>
        ) : (
          detail('Waveform settings')
        )}
      </>
    )
  }
  if (section === sections[1])
    return (
      <>
        {c.sources.length > 1 && pick}
        {current && <SourceFields p={p} s={current} full={!!full} />}
        <div className="rowActions">
          <button
            className="link"
            disabled={c.sources.length >= 16}
            onClick={() => {
              let id = 1
              while (c.sources.some((s) => s.id === id)) id++
              change((d) => {
                const x = source(id)
                x.chipRate = Math.min(x.chipRate, d.fs)
                x.bandwidth = Math.min(x.bandwidth, d.fs)
                x.sweep = Math.min(x.sweep, d.fs)
                if (c.sources.length) x.kind = 'CW'
                d.sources.push(x)
              })
              p.choose(id)
            }}
          >
            <Plus size={13} /> Add source
          </button>
          {current && !full && detail('Source settings')}
        </div>
      </>
    )
  if (section === sections[2]) {
    const paths = [{ id: 0, channel: c.channel }, ...c.sources],
      id = p.selected
    const cur = paths.find((s) => s.id === id) ?? paths[0]
    const set = (fn: (h: Channel) => void) =>
      change((d) => fn(cur.id ? d.sources.find((s) => s.id === cur.id)!.channel : d.channel))
    const label = channelLabel(cur.channel)
    return (
      <>
        <Field name="AWGN" tip="SNR relative to transmitter power before channel loss">
          <Toggle
            title="Enable AWGN"
            value={c.snr < 150}
            onChange={(v) => change((d) => (d.snr = v ? 10 : 150))}
          />
        </Field>
        {c.snr < 150 && (
          <Field name="SNR">
            <Num value={c.snr} unit="dB" min={-100} max={149} onChange={(v) => change((d) => (d.snr = v))} />
          </Field>
        )}
        <Field name="Path">
          <Select
            title="Path"
            value={cur.id}
            options={paths.map((x) => x.id)}
            names={['Desired', ...listLabels(c)]}
            onChange={p.choose}
          />
        </Field>
        {full ? (
          <Path h={cur.channel} set={set} />
        ) : (
          <>
            <Field name="Preset">
              <Select
                value={label}
                options={label === 'Custom' ? [...channelNames, 'Custom'] : channelNames}
                onChange={(v) => set((d) => Object.assign(d, channel(channelNames.indexOf(v))))}
              />
            </Field>
            {detail('Edit channel & taps')}
          </>
        )}
      </>
    )
  }
  if (section === sections[3]) {
    const rx = c.rx,
      { flag, num } = fields(rx, (fn) => change((d) => fn(d.rx)))
    const levels = adc.includes(rx.bits) ? adc : [...adc, rx.bits]
    return (
      <>
        <Field name="ADC">
          <Select
            title="ADC resolution"
            value={rx.bits}
            options={levels}
            names={levels.map((v) => (v ? v + '-bit' : 'Ideal float'))}
            onChange={(v) => change((d) => (d.rx.bits = v))}
          />
        </Field>
        {flag('agc', 'Auto gain')}
        {!rx.agc && num('gain', 'Gain', 'dB', -100, 100)}
        {num('fullScale', 'Full scale', 'V', 0.00001)}
        {full ? (
          <>
            {num(
              'bandwidth',
              'Receiver BW',
              'kHz',
              0,
              c.fs / 1000,
              undefined,
              'Zero disables the input low-pass filter',
              1000,
            )}
            {num('iqGain', 'IQ gain error', 'dB', -60, 60)}
            {num('iqPhase', 'IQ phase error', '°', -90, 90)}
            {num('dc', 'DC offset', 'V')}
            {num('compression', 'Soft limiter', 'V', 0, 1e5, undefined, 'Zero disables compression')}
            <button
              className="smallBtn"
              onClick={() =>
                change(
                  (d) =>
                    (d.rx = {
                      bits: 8,
                      agc: true,
                      gain: 0,
                      fullScale: 1,
                      iqGain: 0.3,
                      iqPhase: 1,
                      compression: 0,
                      dc: 0.01,
                      bandwidth: 0.8 * c.fs,
                    }),
                )
              }
            >
              Apply generic 8-bit SDR
            </button>
            <h4>Synchronization</h4>
            <div className="note">
              Coherent · known clock, direct delay, gain, phase and frequency. No fading or multipath
              equalizer.
            </div>
            {p.data && (
              <>
                <h4>ADC measurements</h4>
                {[
                  ['Peak utilization', p.data.result.metrics.utilization, '%'],
                  ['Clipped IQ', p.data.result.metrics.clipped, '%'],
                  ['Granular noise', p.data.result.metrics.quantization, 'dB'],
                ].map(([k, v, u]) => (
                  <Field key={k} name={String(k)}>
                    <code>
                      {fmt(+v)} {u}
                    </code>
                  </Field>
                ))}
              </>
            )}
          </>
        ) : (
          detail('Receiver settings')
        )}
      </>
    )
  }
  if (section === sections[4]) {
    const a = c.cancel,
      m = a.method,
      adaptive = ['LMS', 'NLMS', 'RLS'].includes(m),
      fir = adaptive || ['LS FIR', 'Reference RX'].includes(m),
      filter = ['Bandpass', 'Bandstop', 'Notch'].includes(m)
    const { flag, num, sel } = fields(a, (fn) => change((d) => fn(d.cancel)))
    return (
      <>
        <Field name="Algorithm">
          <Select
            title="Algorithm"
            value={m}
            options={algorithms}
            names={algorithmNames}
            onChange={(v) =>
              change((d) => {
                d.cancel.method = v
                if (v === 'RLS') d.cancel.length = Math.min(32, a.length)
              })
            }
          />
        </Field>
        {m !== 'None' &&
          sel(
            'stage',
            'Stage',
            ['Pre-ADC', 'Post-ADC'],
            ['Pre-ADC · ideal', 'Post-ADC · DSP'],
            'Ideal analog subtraction ahead of the entire receiver or digital subtraction after conversion',
          )}
        {(fir || (filter && m !== 'Notch')) &&
          num('length', 'Filter length', 'taps', 1, m === 'RLS' ? 32 : 128, 1)}
        {['LMS', 'NLMS'].includes(m) && num('rate', 'Step size μ', '', 0, 1.99)}
        {m === 'RLS' && num('forgetting', 'Forgetting λ', '', 0.9, 1)}
        {filter && (
          <>
            {num('center', 'Center', 'kHz', -c.fs / 2000, c.fs / 2000, undefined, undefined, 1000)}
            {num('bandwidth', 'Bandwidth', 'kHz', 0.001, c.fs / 1000, undefined, undefined, 1000)}
          </>
        )}
        {full ? (
          <>
            {adaptive && flag('adapt', 'Keep adapting', 'Disable to freeze the weights after training')}
            {(fir || m === 'Scalar') && (
              <>
                {num('regularization', 'Regularization', '', 1e-9, 1)}
                {(!adaptive || !a.adapt) && num('training', 'Training', 'samp', 1, c.n, 1)}
              </>
            )}
            {!filter && !['Oracle', 'None'].includes(m) && (
              <button className="link" onClick={() => show('Reference')}>
                Configure reference <ChevronRight size={14} />
              </button>
            )}
          </>
        ) : fir || m === 'Scalar' ? (
          detail('Algorithm settings')
        ) : null}
        {!full && m === 'Known' && (
          <Field name="Phase error">
            <Num
              title="Reference phase error"
              value={c.ref.phase}
              min={-360}
              max={360}
              unit="°"
              onChange={(v) => change((d) => (d.ref.phase = v))}
            />
          </Field>
        )}
      </>
    )
  }
  if (section === sections[5]) {
    const r = c.ref,
      { num, sel } = fields(r, (fn) => change((d) => fn(d.ref)))
    return (
      <>
        {c.cancel.method !== 'Reference RX' &&
          sel(
            'model',
            'Reference path',
            ['Direct', 'Channel', 'Omit taps', 'Custom'],
            ['TX waveform', 'Exact channel', 'Omit echoes', 'Independent'],
          )}
        {num('phase', 'Phase error', '°', -360, 360)}
        {num(
          'timing',
          'Timing error',
          'samp',
          -c.n,
          c.n,
          undefined,
          'Positive shifts delay the reference. Fractional samples allowed.',
        )}
        {num('snr', 'Reference SNR', 'dB', -100, 150, undefined, '150 disables reference noise')}
        {full ? (
          <>
            {c.sources.some(
              (s) =>
                s.enabled &&
                !['CW', 'Chirp', 'Wandering'].includes(s.kind) &&
                !(s.kind === 'PN' && s.sequence === 'Pattern'),
            ) && num('seedError', 'Seed error', '', -1e7, 1e7, 1)}
            {c.sources.some((s) => s.enabled && ['PN', 'Recording'].includes(s.kind)) &&
              num('position', 'Start error', 'steps', -131071, 131071, 1, 'PN chips or recording samples')}
            {num('gain', 'Gain error', 'dB', -60, 60)}
            {num('offset', 'Frequency error', 'Hz')}
            {num('ppm', 'Clock error', 'ppm', -100000, 100000)}
            {num('availability', 'Availability', '%', 0, 100)}
            {c.sources.map((s, i) => (
              <Field key={s.id} name={'Supply J' + s.id}>
                <Toggle
                  title={'Supply J' + s.id}
                  value={s.supplied}
                  onChange={(v) => change((d) => (d.sources[i].supplied = v))}
                />
              </Field>
            ))}
            {(c.cancel.method === 'Reference RX' || r.model === 'Custom') && (
              <details open>
                <summary>Reference receiver path</summary>
                <Path h={r.channel} set={(fn) => change((d) => fn(d.ref.channel))} />
              </details>
            )}
            <ReferenceTable c={c} />
          </>
        ) : (
          detail('Reference errors')
        )}
      </>
    )
  }
  const a = plots.analysis
  const { sel, num } = fields(a, (fn) => {
    const d = { ...a }
    fn(d)
    setPlots({ analysis: d })
  })
  const v = fields(plots, (fn) => {
    const d = { ...plots }
    fn(d)
    setPlots(d)
  })
  return (
    <>
      {sel(
        'size',
        'FFT size',
        [128, 256, 512, 1024, 2048, 4096, 8192, 16384].filter((x) => x <= c.n || x === a.size),
      )}
      {sel('window', 'Window', windows)}
      {num('averages', 'Averages', '', 1, 64, 1)}
      {v.flag('peak', 'Peak hold')}
      {full ? (
        <>
          <h4>Spectrum & waveform</h4>
          {traces.map((k) => (
            <Field name={traceNames[k]} key={k}>
              <Toggle
                title={traceNames[k]}
                value={plots.traces.includes(k)}
                onChange={(b) =>
                  setPlots({ traces: b ? [...plots.traces, k] : plots.traces.filter((t) => t !== k) })
                }
              />
            </Field>
          ))}
          <h4>Waterfall</h4>
          {sel(
            'waterfall',
            'Input',
            traces,
            traces.map((k) => traceNames[k]),
          )}
          {num('history', 'History', 'rows', 8, 512, 1)}
          {v.flag('auto', 'Auto range')}
          {!plots.auto && (
            <>
              {v.num('minDb', 'Floor', 'dB/Hz', -300, plots.maxDb - 1)}
              {v.num('maxDb', 'Ceiling', 'dB/Hz', plots.minDb + 1, 200)}
            </>
          )}
          <h4>Symbol views</h4>
          {v.flag('density', 'Density shading')}
          {v.num('persistence', 'Eye persistence', 'symbols', 2, 2000, 1)}
        </>
      ) : (
        detail('Plot settings')
      )}
    </>
  )
}
