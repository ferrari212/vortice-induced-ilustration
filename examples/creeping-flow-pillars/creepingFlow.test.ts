import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { FeascriptField, type SampledFlow } from './feascriptField.js'
import { CHANNEL, PILLAR_RADIUS, PILLARS } from './pillarArray.js'
import { solvePillarArray, type SolverProgress } from './solvePillarArray.js'

describe('FeascriptField', () => {
  // u = x and v = y on a 4 by 2 domain, which bilinear interpolation gives back exactly
  const columns = 5
  const rows = 3
  const cells = Array.from({ length: columns * rows }, (_, i) => i)
  const flow: SampledFlow = {
    ...{ columns, rows, width: 4, height: 2, maxSpeed: 5 },
    u: Float32Array.from(cells, (i) => i % columns),
    v: Float32Array.from(cells, (i) => Math.floor(i / columns)),
  }
  const field = new FeascriptField(flow, { width: 400, height: 200 }, 0.1)

  it('interpolates, scales to pixels per frame and flips the vertical axis', () => {
    // Canvas (150, 50) is the point (1.5, 1.5) of the domain, and one unit is 100 pixels
    const { x, y } = field.velocityAt(150, 50)
    expect(x).toBeCloseTo(1.5 * 100 * 0.1, 5)
    expect(y).toBeCloseTo(-1.5 * 100 * 0.1, 5)
    expect(field.pixelsPerFrame).toBeCloseTo(10, 10)
  })

  it('uses the velocity at the edge for points beyond it', () => {
    expect(field.velocityAt(450, 100)).toEqual(field.velocityAt(400, 100))
    expect(field.velocityAt(100, -20)).toEqual(field.velocityAt(100, 0))
  })
})

describe('the solved pillar array', () => {
  const size = { width: 800, height: 200 }
  let flow: SampledFlow
  let field: FeascriptField
  const progress: SolverProgress[] = []

  beforeAll(async () => {
    const mesh = readFileSync(new URL('./pillar_triang_quadratic.msh', import.meta.url), 'utf8')
    flow = await solvePillarArray(mesh, { onProgress: (step) => progress.push(step) })
    field = new FeascriptField(flow, size, 0.01) // 1 pixel per frame at the inlet speed
  }, 60_000)

  const speedAt = (x: number, y: number) => {
    const velocity = field.velocityAt(x * 100, size.height - y * 100)
    return Math.hypot(velocity.x, velocity.y)
  }

  it('has the highest speed given in the FEAScript tutorial', () => {
    expect(flow.maxSpeed).toBeGreaterThan(5.13)
    expect(flow.maxSpeed).toBeLessThan(5.23)
  })

  it('keeps nearly all of that speed on the sample grid', () => {
    let highest = 0
    for (let i = 0; i < flow.u.length; i++) highest = Math.max(highest, Math.hypot(flow.u[i], flow.v[i]))
    expect(highest).toBeGreaterThan(0.95 * flow.maxSpeed)
    expect(highest).toBeLessThan(1.02 * flow.maxSpeed)
  })

  it('stands still inside the pillars', () => {
    for (const { x, y } of PILLARS) {
      expect(speedAt(x, y)).toBe(0)
      for (let angle = 0; angle < 6; angle++) {
        const radius = 0.8 * PILLAR_RADIUS
        expect(speedAt(x + radius * Math.cos(angle), y + radius * Math.sin(angle))).toBe(0)
      }
    }
  })

  it('lets out as much fluid as it takes in', () => {
    const flowRate = (column: number) => {
      let rate = 0
      for (let row = 1; row < flow.rows; row++) {
        const [below, above] = [row - 1, row].map((r) => flow.u[r * flow.columns + column])
        rate += ((below + above) / 2) * (CHANNEL.height / (flow.rows - 1))
      }
      return rate
    }
    const inlet = flowRate(0)
    expect(inlet).toBeGreaterThan(1.8)
    for (const column of [40, 120, 200, 280, flow.columns - 1]) {
      expect(Math.abs(flowRate(column) / inlet - 1)).toBeLessThan(0.05)
    }
  })

  it('reports the mesh first, then how much of the solution is sampled', () => {
    const [first, ...rest] = progress
    if (first.stage !== 'solving') throw new Error('The first report must have the mesh.')
    let area = 0
    for (let i = 0; i < first.triangles.length; i += 6) {
      const [x1, y1, x2, y2, x3, y3] = first.triangles.subarray(i, i + 6)
      area += Math.abs((x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1)) / 2
    }
    // The triangles fill the channel around the pillars, so they are drawn in the right place
    const expected = CHANNEL.width * CHANNEL.height - PILLARS.length * Math.PI * PILLAR_RADIUS ** 2
    expect(Math.abs(area / expected - 1)).toBeLessThan(0.01)

    let last = -1
    for (const step of rest) {
      if (step.stage !== 'sampling') throw new Error('Only the first report has the mesh.')
      expect(step.done).toBeGreaterThan(last)
      last = step.done
      expect(step.speeds.length).toBe(first.triangles.length / 6)
      expect(Math.min(...step.speeds)).toBeGreaterThanOrEqual(0)
      expect(Math.max(...step.speeds)).toBeLessThanOrEqual(1)
    }
    expect(rest.length).toBeGreaterThan(5)
    expect(last).toBeLessThan(1)
  })

  it('flows from left to right between the pillars', () => {
    expect(field.velocityAt(250, 100).x).toBeGreaterThan(1.3)
    expect(field.velocityAt(550, 100).x).toBeGreaterThan(1.3)
  })
})
