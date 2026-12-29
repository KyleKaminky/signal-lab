import { simulate } from './engine'
import { analyze, type AnalysisSettings } from '../dsp/analysis'
import type { Config } from '../model'
const worker = self as unknown as DedicatedWorkerGlobalScope
worker.onmessage = ({ data }: { data: { config: Config; settings: AnalysisSettings; id: number } }) => {
  try {
    const { config, settings } = data
    const result = simulate(config)
    const analysis = analyze(config, result, settings)
    const transfer = new Set<ArrayBuffer>()
    function find(x: unknown) {
      if (ArrayBuffer.isView(x)) transfer.add(x.buffer as ArrayBuffer)
      else if (x && typeof x === 'object') Object.values(x).forEach(find)
    }
    find(result)
    find(analysis)
    worker.postMessage({ result, analysis, config, settings, id: data.id }, [...transfer])
  } catch (error) {
    worker.postMessage({ error: String(error), id: data.id })
  }
}
