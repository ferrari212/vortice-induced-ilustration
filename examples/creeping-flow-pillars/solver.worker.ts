import type { VelocityPoint } from '../../src/index.js'
import meshUrl from './pillar_triang_quadratic.msh?url'
import { solvePillarArray } from './solvePillarArray.js'

/** What the worker sends to the page: the mesh when it starts to solve, then the solution or an error. */
export type SolverMessage = { triangles: Float32Array } | { points: VelocityPoint[]; seconds: number } | { error: string }

const send = (message: SolverMessage) => self.postMessage(message)

async function run(): Promise<void> {
  const response = await fetch(new URL(meshUrl, import.meta.url))
  if (!response.ok) throw new Error(`The mesh could not be loaded (HTTP ${response.status}).`)
  const meshText = await response.text()
  const start = performance.now()
  const points = await solvePillarArray(meshText, (triangles) => send({ triangles }))
  send({ points, seconds: (performance.now() - start) / 1000 })
}

run().catch((error: unknown) => send({ error: error instanceof Error ? error.message : String(error) }))
