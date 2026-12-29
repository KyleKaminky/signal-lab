// Single worker, one in-flight job, one replaceable pending job.
// If a slider changes mid-computation, show the finished preview while
// computing the most recent value. Do not build a backlog of stale jobs.
export function latest<Request extends object, Response extends { id: number }>(
  worker: Worker,
  complete: (request: Request, response: Response, settled: boolean) => void,
) {
  let id = 0,
    active: Request | undefined,
    queued: Request | undefined
  function send(request: Request) {
    active = request
    worker.postMessage({ ...request, id: ++id })
  }
  worker.onmessage = ({ data }: MessageEvent<Response>) => {
    if (!active || data.id !== id) return
    const finished = active,
      next = queued
    active = queued = undefined
    if (next) send(next)
    complete(finished, data, !next)
  }
  return (request: Request) => {
    if (active) queued = request
    else send(request)
  }
}
