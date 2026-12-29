import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
export const fmt = (v: number, n = 2) =>
  Number.isNaN(v) ? '—' : !Number.isFinite(v) ? (v < 0 ? '−∞' : '∞') : v.toFixed(n)
export const berText = (v: number) =>
  Number.isNaN(v) ? '—' : v === 0 ? '0' : v < 0.01 ? v.toExponential(2) : v.toFixed(4)
export const short = (v: number, n = 4) => +v.toFixed(n)
export function Select<T extends number | string>({
  value,
  onChange,
  options,
  names,
  title,
}: {
  value: T
  onChange: (v: T) => void
  options: readonly T[]
  names?: readonly string[]
  title?: string
}) {
  return (
    <span className="selectBox">
      <select
        aria-label={title}
        title={title}
        value={value}
        onChange={(e) => onChange(options[e.target.selectedIndex])}
      >
        {options.map((k, i) => (
          <option key={k} value={k}>
            {names?.[i] ?? k}
          </option>
        ))}
      </select>
      <ChevronDown size={13} />
    </span>
  )
}
export function Num({
  value,
  onChange,
  min = -1e7,
  max = 1e7,
  step = 'any',
  unit,
  title,
  digits = 6,
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number | 'any'
  unit?: string
  title?: string
  digits?: number
}) {
  const [draft, set] = useState<string>()
  const commit = () => {
    const v = Number(draft)
    if (draft && Number.isFinite(v)) {
      const next = Math.min(max, Math.max(min, step === 1 ? Math.round(v) : v))
      if (next !== value) onChange(next)
    }
    set(undefined)
  }
  return (
    <span className="numeric">
      <input
        type="number"
        title={title}
        aria-label={title}
        min={min}
        max={max}
        step={step}
        value={draft ?? short(value, digits)}
        onChange={(e) => set(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            e.stopPropagation()
            set(undefined)
          }
        }}
      />
      {unit && <span>{unit}</span>}
    </span>
  )
}
export function Field({ name, tip, children }: { name: string; tip?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span title={tip} className={tip ? 'hint' : ''}>
        {name}
      </span>
      {children}
    </label>
  )
}
export function Toggle({
  value,
  onChange,
  title,
}: {
  value: boolean
  onChange: (v: boolean) => void
  title: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={title}
      title={title}
      className={'toggle ' + (value ? 'on' : '')}
      onClick={() => onChange(!value)}
    >
      <i />
    </button>
  )
}
export function Seg({
  value,
  options,
  change,
}: {
  value: string
  options: string[]
  change: (s: string) => void
}) {
  return (
    <div className="segments">
      {options.map((s) => (
        <button key={s} className={s === value ? 'chosen' : ''} onClick={() => change(s)}>
          {s}
        </button>
      ))}
    </div>
  )
}
export function IconButton({
  tip,
  children,
  click,
  active = false,
  disabled = false,
}: {
  tip: string
  children: ReactNode
  click: () => void
  active?: boolean
  disabled?: boolean
}) {
  return (
    <button
      title={tip}
      aria-label={tip}
      disabled={disabled}
      onClick={click}
      className={'iconButton ' + (active ? 'chosen' : '')}
    >
      {children}
    </button>
  )
}
