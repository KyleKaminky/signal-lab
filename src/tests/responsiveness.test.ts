import { expect, test, vi } from 'vitest'
import { latest } from '../simulation/latest'
import { CaptureView, type Capture } from '../components/state'

function harness() {
  const worker = { postMessage: vi.fn() } as unknown as Worker
  const complete = vi.fn()
  const submit = latest<{ value: number }, { id: number; error?: string }>(worker, complete)
  const reply = (id: number, error?: string) =>
    worker.onmessage!(new MessageEvent('message', { data: { id, error } }))
  return { worker, complete, submit, reply }
}

test('drag starts immediately, shows the first preview, then processes only the most recent value', () => {
  const { worker, submit, reply, complete } = harness()
  submit({ value: 0 })
  expect(worker.postMessage).toHaveBeenCalledWith({ id: 1, value: 0 })
  for (let i = 1; i <= 60; i++) submit({ value: i })
  expect(worker.postMessage).toHaveBeenCalledTimes(1)
  reply(1)
  expect(complete).toHaveBeenLastCalledWith({ value: 0 }, expect.objectContaining({ id: 1 }), false)
  expect(worker.postMessage).toHaveBeenLastCalledWith({ id: 2, value: 60 })
  reply(2)
  expect(complete).toHaveBeenLastCalledWith({ value: 60 }, expect.objectContaining({ id: 2 }), true)
  expect(worker.postMessage).toHaveBeenCalledTimes(2)
})
test('late replies cannot substitute for new values and a failed job releases the queue', () => {
  const { worker, submit, reply, complete } = harness()
  submit({ value: 3 })
  submit({ value: 4 })
  reply(1, 'Calculation failed')
  reply(1)
  expect(complete).toHaveBeenCalledTimes(1)
  reply(2)
  expect(complete).toHaveBeenLastCalledWith({ value: 4 }, expect.objectContaining({ id: 2 }), true)
  submit({ value: 5 })
  expect(worker.postMessage).toHaveBeenLastCalledWith({ id: 3, value: 5 })
})
test('the profiler cannot enumerate the capture buffers and consumers get the original data', () => {
  const packet = {
    result: { received: new Float64Array([1, 0]) },
    analysis: { waterfall: new Float32Array([1]) },
    config: { seed: 2 },
    settings: { size: 1024 },
  } as unknown as Capture
  const view = new CaptureView(packet)
  expect(Object.keys(view)).toEqual([])
  expect(view.result).toBe(packet.result)
  expect(view.analysis).toBe(packet.analysis)
  expect(view.config).toBe(packet.config)
  expect(view.settings).toBe(packet.settings)
})
