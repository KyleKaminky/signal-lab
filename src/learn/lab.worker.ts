import { labs } from './course'
import type { LabId, Values } from './types'
self.onmessage = ({
  data: { lab, values, id },
}: MessageEvent<{ lab: LabId; values: Values; id: number }>) => {
  try {
    const view = labs.find((l) => l.id === lab)!.run(values)
    self.postMessage({ id, view })
  } catch (e) {
    self.postMessage({ id, error: e instanceof Error ? e.message : String(e) })
  }
}
