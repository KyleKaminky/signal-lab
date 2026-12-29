import type { Config, Result } from '../model'
import { defaultAnalysis, type AnalysisSettings, type Analysis, type Trace } from '../dsp/analysis'
export interface Capture {
  config: Config
  settings: AnalysisSettings
  analysis: Analysis
  result: Result
}
export interface PlotOptions {
  isolated?: boolean
  analysis: AnalysisSettings
  traces: Trace[]
  peak: boolean
  minDb: number
  maxDb: number
  auto: boolean
  persistence: number
  density: boolean
  waveMode: string
  convergence: string
  impulse: string
}
export const initialPlots: PlotOptions = {
  analysis: defaultAnalysis,
  traces: ['clean', 'interference', 'received', 'recovered'],
  peak: false,
  minDb: -100,
  maxDb: -40,
  auto: true,
  persistence: 120,
  density: true,
  waveMode: 'I',
  convergence: 'Depth',
  impulse: 'Magnitude',
}
export const sections = [
  'Communication signal',
  'Interference sources',
  'Propagation channel',
  'Receiver',
  'Cancellation',
  'Reference',
  'Visualization',
] as const
export type Section = (typeof sections)[number]
export type Drawer = Section | 'Documentation' | 'Measurements' | 'Export IQ' | null
export interface ControlsProps {
  c: Config
  change: (fn: (c: Config) => void) => void
  plots: PlotOptions
  setPlots: (p: Partial<PlotOptions>) => void
  show: (name: Drawer) => void
  selected: number
  choose: (id: number) => void
  data?: Capture
}
export const plotNames = [
  'Spectrum',
  'Waterfall',
  'Constellation',
  'Cancellation convergence',
  'Payload recovery',
  'Waveform',
  'Eye diagram',
  'Impulse response',
  'Cross-correlation',
  'BER & EVM history',
  'ADC histogram',
  'Signal path',
] as const
export type Plot = (typeof plotNames)[number]

// React's development profiler enumerates changed props, including each IQ
// sample. Keep the large payload private and share it without copying it.
export class CaptureView implements Capture {
  readonly #capture: Capture

  constructor(capture: Capture) {
    this.#capture = capture
  }

  get config() {
    return this.#capture.config
  }
  get settings() {
    return this.#capture.settings
  }
  get result() {
    return this.#capture.result
  }
  get analysis() {
    return this.#capture.analysis
  }
}
