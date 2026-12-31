import { FEAScriptModel, importGmshMesh } from 'feascript'
import type { VelocityPoint } from '../../src/index.js'

/**
 * Solves the slow (Stokes) flow through the pillar array with FEAScript. It takes a few seconds, so call it
 * from a worker in the browser.
 * @param meshText - The contents of the Gmsh file
 * @param onMesh - Called before solving, with the corners of each triangle in a row: x1, y1, x2, y2, x3, y3
 * @returns The velocity at each node of the mesh, in the units of the solver
 */
export async function solvePillarArray(
  meshText: string,
  onMesh?: (triangles: Float32Array) => void,
): Promise<VelocityPoint[]> {
  const mesh = await importGmshMesh({ text: async () => meshText })
  onMesh?.(triangleCorners(mesh))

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
  const { u, v } = model.solve().fields!

  const { nodesXCoordinates: xs, nodesYCoordinates: ys } = mesh
  return Array.from(xs, (x, node) => [x, ys![node], u[node], v[node]])
}

type Mesh = Awaited<ReturnType<typeof importGmshMesh>>

function triangleCorners(mesh: Mesh): Float32Array {
  // FEAScript 0.4 leaves the triangles out of its type. Each has three corners, then three nodes on its sides.
  // The nodes are numbered from 1
  const { nodalNumbering } = mesh as Mesh & { nodalNumbering: { triangleElements: number[][] } }
  return Float32Array.from(
    nodalNumbering.triangleElements.flatMap((nodes) =>
      nodes.slice(0, 3).flatMap((node) => [mesh.nodesXCoordinates[node - 1], mesh.nodesYCoordinates![node - 1]]),
    ),
  )
}
