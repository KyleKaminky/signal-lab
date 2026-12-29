import { useState, useRef, useLayoutEffect } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type Capture } from './state'
import { IconButton, Select, berText } from './fields'
import { colors } from '../dsp/analysis'
function byte(x: Uint8Array, j: number) {
  let value = 0
  for (let i = 0; i < 8; i++) value = 2 * value + x[j + i]
  return value
}
function ImagePlot({ x, original }: { x: Uint8Array; original: Uint8Array }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    ctx.clearRect(0, 0, 64, 64)
    for (let p = 0; p < 256; p++) {
      const val = byte(x, p * 8),
        i = (p % 16) * 4,
        j = Math.floor(p / 16) * 4
      if (Number.isNaN(val)) continue
      ctx.fillStyle = 'rgb(' + [val, val, val].join(',') + ')'
      ctx.fillRect(i, j, 4, 4)
      if (val !== byte(original, p * 8)) {
        ctx.fillStyle = colors.interference
        ctx.fillRect(i, j, 1, 1)
      }
    }
  }, [x, original])
  return <canvas ref={ref} width={64} height={64} />
}
function AudioTrace({
  audio,
  color,
  start,
  count,
}: {
  audio: Float64Array
  color: string
  start: number
  count: number
}) {
  // Display identical, consecutive indices in all three traces. Each uses
  // its own full-scale peak, reported for comparison in the tooltip.
  const v = Array.from(audio.subarray(start, start + count))
  if (!v.length) return <span>—</span>
  const max = Math.max(1, ...v.map(Math.abs))
  return (
    <svg width="100%" height="100%" viewBox={'0 -1 ' + count + ' 2'} preserveAspectRatio="none">
      <title>
        Samples {start}–{start + v.length - 1} · ±{max.toPrecision(4)}
      </title>
      <polyline
        vectorEffect="non-scaling-stroke"
        stroke={color}
        fill="none"
        strokeWidth="1"
        points={v.map((y, i) => i + ',' + -y / max).join(' ')}
      />
    </svg>
  )
}
export function Payload({ data }: { data: Capture }) {
  const r = data.result,
    raw = data.config.signal.payload
  const [mode, setMode] = useState(raw === 'ASCII' ? 'ASCII' : raw === 'Image' ? 'Image' : 'Bits')
  const [offset, seek] = useState(0)
  const [width, setWidth] = useState(300)
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const o = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width - (window.innerHeight <= 730 ? 90 : 0)),
    )
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [])
  const rowSize = mode === 'Bits' ? 4 : 8
  const page =
    Math.max(1, Math.floor((width - 20) / (mode === 'Bits' ? 44 : mode === 'Hex' ? 27 : 10))) * rowSize
  const position = Math.min(offset, Math.floor(Math.max(0, r.tx.bits.length - 1) / page) * page)
  const span = Math.min(8192, Math.max(32, Math.round((3 * data.config.fs) / data.config.signal.tone)))
  const audioEnd = r.after.audio?.length ?? 0
  const audioStart = Math.max(0, audioEnd - span)
  const columns = mode === 'Image' || r.tx.audio
  return (
    <div ref={ref} className="payload">
      {!r.tx.audio && (
        <div className="payloadTools">
          <Select
            title="Payload view"
            options={['Bits', 'ASCII', 'Hex', 'Image']}
            value={mode}
            onChange={(s) => {
              setMode(s)
              seek(0)
            }}
          />
          <span />
          {mode === 'Image' ? (
            <code>{Math.min(256, r.tx.bits.length >> 3)} / 256 px</code>
          ) : (
            <>
              <IconButton
                tip="Previous bits"
                disabled={!position}
                click={() => seek(Math.max(0, position - page))}
              >
                <ChevronLeft size={15} />
              </IconButton>
              <code>
                {r.tx.bits.length ? position + 1 : 0}–{Math.min(position + page, r.tx.bits.length)} /{' '}
                {r.tx.bits.length}
              </code>
              <IconButton
                tip="Next bits"
                disabled={position + page >= r.tx.bits.length}
                click={() => seek(position + page)}
              >
                <ChevronRight size={15} />
              </IconButton>
            </>
          )}
        </div>
      )}
      <div className={'payloadRows ' + (columns ? 'columns' : '')}>
        {[r.tx, r.before, r.after].map((obj, i) => {
          const color = [colors.clean, colors.received, colors.recovered][i]
          const x = obj.bits,
            parts = []
          for (let j = position; j < Math.min(position + page, x.length); j += rowSize) {
            if (mode === 'Bits') {
              parts.push(
                <span key={j}>
                  {Array.from(x.subarray(j, j + 4), (b, k) => (
                    <b className={b !== r.tx.bits[j + k] ? 'bad' : ''} key={k}>
                      {b}
                    </b>
                  ))}
                </span>,
              )
            } else {
              const n = byte(x, j)
              if (!Number.isFinite(n)) continue
              const text =
                mode === 'Hex'
                  ? n.toString(16).toUpperCase().padStart(2, '0')
                  : n >= 32 && n < 127
                    ? String.fromCharCode(n)
                    : '·'
              parts.push(
                <b title={'0x' + n.toString(16)} className={n === byte(r.tx.bits, j) ? '' : 'bad'} key={j}>
                  {text}
                </b>,
              )
            }
          }
          return (
            <div key={i} className="payloadItem" style={{ color }}>
              <div className="payloadText">
                <i className="dot" />
                {['Transmitted', 'Received', 'Recovered'][i]}
                {i > 0 && !obj.audio && (
                  <code>BER {berText(i === 1 ? r.metrics.berBefore : r.metrics.ber)}</code>
                )}
              </div>
              {obj.audio ? (
                <AudioTrace
                  audio={obj.audio}
                  color={color}
                  start={audioStart}
                  count={Math.max(1, audioEnd - audioStart)}
                />
              ) : mode === 'Image' ? (
                <ImagePlot x={x} original={r.tx.bits} />
              ) : (
                <div className={'bits ' + mode}>{parts.length ? parts : '—'}</div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
