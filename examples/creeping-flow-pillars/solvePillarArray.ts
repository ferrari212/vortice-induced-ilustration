import { evaluateSolution, FEAScriptModel, importGmshMesh } from 'feascript'
import type { SampledFlow } from './feascriptField.js'
import { CHANNEL } from './pillarArray.js'

/** What the solver is doing, for the page to show. */
export type SolverProgress =
  /** The equations are being solved. FEAScript does this in one go, so nothing says how far it is. */
  | { stage: 'solving'; triangles: Float32Array }
  /** The solution is being sampled from left to right. */
  | { stage: 'sampling'; done: number; speeds: Float32Array }

/** The grid is sampled in strips of this many columns, with a progress report before each strip. */
const STRIP = 20

export interface SolveOptions {
  /** The number of sample points along the channel. */
  columns?: number
  /** The number of sample points across the channel. */
  rows?: number
  /** Called at each new stage, and several times while sampling. */
  onProgress?: (progress: SolverProgress) => void
}

/**
 * Solves the slow (Stokes) flow through the pillar array with FEAScript, then samples the velocity on a
 * regular grid. It takes a few seconds, so call it from a worker in the browser.
 * @param meshText - The contents of the Gmsh file
 */
export async function solvePillarArray(meshText: string, options: SolveOptions = {}): Promise<SampledFlow> {
  const { columns = 321, rows = 81, onProgress } = options
  const mesh = await readMesh(meshText)
  onProgress?.({ stage: 'solving', triangles: triangleCorners(mesh) })

  const model = new FEAScriptModel()
  model.setModelConfig('creepingFlow', {
    solver: { method: 'lusolve' },
    coefficientFunctions: { viscosity: 1 },
  })
  model.setMesh(mesh)
  model.addBoundaryCondition('inlet', { type: 'constantVelocity', u: 1, v: 0 })
  model.addBoundaryCondition('walls', { type: 'constantVelocity', u: 0, v: 0 })
  model.addBoundaryCondition('pillars', { type: 'constantVelocity', u: 0, v: 0 })
  model.addBoundaryCondition('outlet', { type: 'stressFree' })
  const result = model.solve()

  const nodeSpeeds = result.fields!.velocityMagnitude
  let maxSpeed = 0
  for (const speed of nodeSpeeds) maxSpeed = Math.max(maxSpeed, speed)
  const speeds = Float32Array.from(corners(mesh), ([a, b, c]) => (nodeSpeeds[a] + nodeSpeeds[b] + nodeSpeeds[c]) / 3 / maxSpeed)

  const flow: SampledFlow = {
    ...{ columns, rows, ...CHANNEL, maxSpeed },
    u: new Float32Array(columns * rows),
    v: new Float32Array(columns * rows),
  }
  for (let start = 0; start < columns; start += STRIP) {
    onProgress?.({ stage: 'sampling', done: start / columns, speeds })
    const indices: number[] = []
    const points: [number, number][] = []
    for (let column = start; column < Math.min(start + STRIP, columns); column++) {
      for (let step = 0; step < rows; step++) {
        // Up one column and down the next: FEAScript finds a point faster when it is close to the one before
        const row = column % 2 === 0 ? step : rows - 1 - step
        indices.push(row * columns + column)
        points.push([(CHANNEL.width * column) / (columns - 1), (CHANNEL.height * row) / (rows - 1)])
      }
    }
    for (const field of ['u', 'v'] as const) {
      const values = evaluateSolution(model, result, points, { field })
      // FEAScript gives NaN inside the pillars. The fluid sticks to them, so zero is the right value there
      indices.forEach((index, i) => (flow[field][index] = Number.isNaN(values[i]) ? 0 : values[i]))
    }
  }
  return flow
}

async function readMesh(meshText: string) {
  const mesh = await importGmshMesh({ text: async () => meshText })
  // FEAScript 0.4 leaves the triangles out of its type. Each has three corners, then three nodes on its sides
  return mesh as typeof mesh & { nodalNumbering: { triangleElements: number[][] } }
}

type PillarMesh = Awaited<ReturnType<typeof readMesh>>

/** The three corner nodes of each triangle. FEAScript numbers nodes from 1, these start at 0. */
function corners({ nodalNumbering }: PillarMesh): number[][] {
  return nodalNumbering.triangleElements.map((nodes) => nodes.slice(0, 3).map((node) => node - 1))
}

/** The corner positions of each triangle in a row: x1, y1, x2, y2, x3, y3. */
function triangleCorners(mesh: PillarMesh): Float32Array {
  return Float32Array.from(
    corners(mesh).flatMap((nodes) => nodes.flatMap((node) => [mesh.nodesXCoordinates[node], mesh.nodesYCoordinates![node]])),
  )
}
