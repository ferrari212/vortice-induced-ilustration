import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { PointField, type VelocityPoint } from '../../src/index.js'
import { CHANNEL, PILLAR_RADIUS, PILLARS } from './pillarArray.js'
import { solvePillarArray } from './solvePillarArray.js'

describe('the solved pillar array', () => {
  let points: VelocityPoint[]
  let field: PointField
  const meshes: Float32Array[] = []

  beforeAll(async () => {
    const mesh = readFileSync(new URL('./pillar_triang_quadratic.msh', import.meta.url), 'utf8')
    points = await solvePillarArray(mesh, (triangles) => meshes.push(triangles))
    field = new PointField(points)
  }, 60_000)

  const speedAt = (x: number, y: number) => {
    const velocity = field.velocityAt(x, y)
    return Math.hypot(velocity.x, velocity.y)
  }

  it('has the highest speed given in the FEAScript tutorial', () => {
    const highest = Math.max(...points.map(([, , u, v]) => Math.hypot(u, v)))
    expect(highest).toBeGreaterThan(5.13)
    expect(highest).toBeLessThan(5.23)
  })

  it('stands still inside the pillars, where the mesh has no points', () => {
    for (const { x, y } of PILLARS) {
      expect(speedAt(x, y)).toBe(0)
      for (let angle = 0; angle < 6; angle++) {
        const radius = 0.95 * PILLAR_RADIUS
        expect(speedAt(x + radius * Math.cos(angle), y + radius * Math.sin(angle))).toBe(0)
      }
    }
  })

  it('lets out as much fluid as it takes in', () => {
    const steps = 400
    const flowRate = (x: number) => {
      let rate = 0
      for (let i = 0; i < steps; i++) rate += field.velocityAt(x, ((i + 0.5) / steps) * CHANNEL.height).x
      return rate * (CHANNEL.height / steps)
    }
    const inlet = flowRate(0)
    expect(inlet).toBeGreaterThan(1.8)
    for (const x of [1, 3, 5, 7, 8]) expect(Math.abs(flowRate(x) / inlet - 1), `at x = ${x}`).toBeLessThan(0.05)
  })

  it('flows from left to right between the pillars', () => {
    expect(field.velocityAt(2.5, 1).x).toBeGreaterThan(1.3)
    expect(field.velocityAt(5.5, 1).x).toBeGreaterThan(1.3)
  })

  it('gives the mesh once, before solving', () => {
    expect(meshes).toHaveLength(1)
    const [triangles] = meshes
    let area = 0
    for (let i = 0; i < triangles.length; i += 6) {
      const [x1, y1, x2, y2, x3, y3] = triangles.subarray(i, i + 6)
      area += Math.abs((x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1)) / 2
    }
    // The triangles fill the channel around the pillars, so they are drawn in the right place
    const expected = CHANNEL.width * CHANNEL.height - PILLARS.length * Math.PI * PILLAR_RADIUS ** 2
    expect(Math.abs(area / expected - 1)).toBeLessThan(0.01)
  })
})
