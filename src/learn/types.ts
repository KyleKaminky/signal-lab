import type { Config } from '../model'
export type LabId = 'signal' | 'fourier' | 'iq' | 'modulation' | 'interference'
export type Values = Record<string, number>
export type Control = {
  key: string
  label: string
  unit?: string
  min: number
  max: number
  step: number
  initial: number
  animate?: boolean
  options?: string[] // 0-indexed, integer, start at 0
  help?: string
  group?: string // collapsible in full lab
  when?: (v: Values) => boolean
}
export type Color = 'cyan' | 'green' | 'orange' | 'blue' | 'yellow' | 'violet' | 'gray'
export type Points = ArrayLike<number>
export type Series = {
  name: string
  color: Color
  x?: Points
  y: Points // use x if provided, else x0 + i*dx
  x0?: number
  dx?: number
  style?: 'line' | 'dots' | 'lineDots' | 'stems' | 'bars' | 'vector' | 'cross' | 'step'
  fill?: boolean // tint towards y=0
  opacity?: number
}
export type Chart = {
  title: string
  xLabel: string
  yLabel: string
  series: Series[]
  xRange?: [number, number]
  yRange?: [number, number]
  square?: boolean // square region for IQ plane
  marker?: { x: number; label?: string }
  note?: string // caption under plot
}
export type Reading = { label: string; value: string; color?: Color }
export type View = { charts: Chart[]; readings: Reading[]; observation?: string } // observation optional live explanation
export type Setup = { label: string; values: Values } // patches full initial values
export type Lab = {
  id: LabId
  title: string
  description: string
  controls: Control[]
  presets: Setup[]
  run: (v: Values) => View // pure DSP in worker. if interference, use toConfig + shared helper
  toConfig?: (v: Values) => Config
}
export type Lesson = {
  slug: string
  lab: LabId
  title: string // short enough for sidebar, 2-6 words
  lead: string // compelling concrete starting point in one or two sentences
  intro?: string[] // 0-2 paragraphs before first interaction
  demo: {
    title: string
    setup: Values
    keys: string[]
    charts: number[]
    readings: number[]
    task: string
    compare?: Setup[]
  }
  // setup overrides lab defaults; keys select controls; indexes into lab.run().charts/readings
  sections: { title: string; paragraphs: string[]; formula?: string; after?: string[]; example?: Setup }[]
  // inline formatting **bold** or $inline LaTeX$. formula is KaTeX display mode without dollar signs.
  derivation?: { title: string; paragraphs: string[]; formula?: string; after?: string[] }
  python?: string // optional short runnable worked numerical example
  check: { question: string; answers: { text: string; why: string }[]; correct: number } // zero-based, misconception-specific feedback
  challenge: {
    solution: Values
    task: string
    hint: string
    verify: (v: Values, view: View) => boolean
    success: string
  }
  sources: { title: string; url: string }[]
}
