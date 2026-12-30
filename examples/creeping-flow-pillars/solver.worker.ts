import type { SampledFlow } from './feascriptField.js'
import meshUrl from './pillar_triang_quadratic.msh?url'
import { solvePillarArray, type SolverProgress } from './solvePillarArray.js'

/** What the worker sends to the page: its progress several times, then the flow or an error once. */
export type SolverMessage = { progress: SolverProgress } | { flow: SampledFlow; seconds: number } | { error: string }

const send = (message: SolverMessage, transfer: Transferable[] = []) => self.postMessage(message, { transfer })

async function run(): Promise<void> {
  const response = await fetch(new URL(meshUrl, import.meta.url))
  if (!response.ok) throw new Error(`The mesh could not be loaded (HTTP ${response.status}).`)
  const meshText = await response.text()
  const start = performance.now()
  const flow = await solvePillarArray(meshText, { onProgress: (progress) => send({ progress }) })
  send({ flow, seconds: (performance.now() - start) / 1000 }, [flow.u.buffer, flow.v.buffer])
}

run().catch((error: unknown) => send({ error: error instanceof Error ? error.message : String(error) }))
