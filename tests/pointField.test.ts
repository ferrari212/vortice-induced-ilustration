import { describe, expect, it } from 'vitest'
import { fitToCanvas, PointField, type RandomSource, type VelocityPoint } from '../src/index.js'
import { seededRandom } from './helpers.js'

/** A velocity that changes linearly, which the field must give back exactly. */
const linear = (x: number, y: number) => ({ x: 1 + 2 * x - y, y: 3 - x + 0.5 * y })

const known = (positions: [number, number][]): VelocityPoint[] =>
  positions.map(([x, y]) => [x, y, linear(x, y).x, linear(x, y).y])

function expectLinear(field: PointField, x: number, y: number, digits = 6): void {
  const velocity = field.velocityAt(x, y)
  expect(velocity.x, `u at ${x}, ${y}`).toBeCloseTo(linear(x, y).x, digits)
  expect(velocity.y, `v at ${x}, ${y}`).toBeCloseTo(linear(x, y).y, digits)
}

const corners: [number, number][] = [
  [0, 0],
  [8, 0],
  [8, 2],
  [0, 2],
]

function randomPositions(count: number, seed: number): [number, number][] {
  const random = seededRandom(seed)
  return Array.from({ length: count }, () => [8 * random(), 2 * random()])
}

describe('PointField', () => {
  type Layout = (random: RandomSource, count: number) => [number, number][]
  const atRandom: Layout = (random, count) => Array.from({ length: count }, () => [8 * random(), 2 * random()])
  const onGrid: Layout = (random, count) => {
    const columns = 2 + Math.floor(random() * 30)
    return Array.from({ length: count }, (_, i) => [(8 * (i % columns)) / (columns - 1), Math.floor(i / columns) / 5])
  }
  const layouts: Record<string, Layout> = {
    'at random': atRandom,
    'on a regular grid': onGrid,
    'on circles': (_random, count) =>
      Array.from({ length: count }, (_, i) => {
        const angle = (Math.PI * i) / 20
        return [2 + Math.floor(i / 40) + 0.3 * Math.cos(angle), 1 + 0.3 * Math.sin(angle)]
      }),
    'in tight groups': (random, count) =>
      Array.from({ length: count }, () => [Math.floor(5 * random()) + 1e-4 * random(), Math.floor(3 * random()) + 1e-4 * random()]),
    'given two or three times': (random, count) => {
      const once = [...atRandom(random, count), ...onGrid(random, count)]
      return [...once, ...once, ...once.slice(0, count)]
    },
    'that nearly coincide': (random, count) => {
      const near = () => 10 ** (-4 - 14 * random()) * (random() < 0.5 ? 1 : -1)
      return atRandom(random, count).flatMap(([x, y]): [number, number][] =>
        Array.from({ length: 1 + Math.floor(4 * random()) }, () => [x + near(), y + near()]),
      )
    },
  }

  it.each(Object.entries(layouts))('is exact for a linear flow, with points %s', (_name, layout) => {
    for (let seed = 1; seed <= 40; seed++) {
      const random = seededRandom(seed)
      const positions = layout(random, 5 + Math.floor(200 * random()))
      const field = new PointField(known(positions))
      for (let i = 0; i < 30; i++) {
        // A position between three of the points is never outside
        const [a, b, c] = [0, 1, 2].map(() => positions[Math.floor(positions.length * random())])
        const [s, t] = [random(), random()].sort((p, q) => p - q)
        const between = (axis: 0 | 1) => s * a[axis] + (t - s) * b[axis] + (1 - t) * c[axis]
        expectLinear(field, between(0), between(1), 4)
      }
    }
  })

  it('gives back the known velocity at each point', () => {
    const random = seededRandom(20)
    const points = randomPositions(400, 21).map((p): VelocityPoint => [...p, random(), random()])
    const field = new PointField(points)
    for (const [x, y, u, v] of points) {
      expect(field.velocityAt(x, y).x).toBeCloseTo(u, 3)
      expect(field.velocityAt(x, y).y).toBeCloseTo(v, 3)
    }
  })

  it('works far from the origin and at any size', () => {
    for (const [offset, size] of [
      [1e6, 1],
      [0, 1e-6],
      [-5000, 1e5],
    ]) {
      const move = ([x, y]: [number, number]): [number, number] => [offset + size * x, offset + size * y]
      const points = [...corners, ...randomPositions(200, 5)].map((p): VelocityPoint => [...move(p), linear(...p).x, linear(...p).y])
      const field = new PointField(points)
      for (const p of randomPositions(100, 6)) expect(field.velocityAt(...move(p)).x).toBeCloseTo(linear(...p).x, 5)
    }
  })

  it('does not depend on the order of the points', () => {
    const random = seededRandom(7)
    const points = randomPositions(300, 8).map((p): VelocityPoint => [...p, random(), random()])
    const [forwards, backwards] = [new PointField(points), new PointField([...points].reverse())]
    for (const p of randomPositions(200, 9)) {
      expect(backwards.velocityAt(...p).x).toBeCloseTo(forwards.velocityAt(...p).x, 5)
    }
  })

  it('never goes beyond the known velocities, also outside the points', () => {
    const random = seededRandom(10)
    const field = new PointField(randomPositions(200, 11).map((p): VelocityPoint => [...p, random(), -random()]))
    for (const [x, y] of randomPositions(2000, 12)) {
      const velocity = field.velocityAt(3 * x - 8, 3 * y - 2)
      expect(velocity.x).toBeGreaterThanOrEqual(-1e-9)
      expect(velocity.x).toBeLessThanOrEqual(1)
      expect(velocity.y).toBeLessThanOrEqual(1e-9)
      expect(velocity.y).toBeGreaterThanOrEqual(-1)
    }
  })

  it('uses the closest velocity on the outline for positions outside', () => {
    const field = new PointField(known(corners))
    for (const [x, y, closestX, closestY] of [
      [9, 1, 8, 1],
      [3, -5, 3, 0],
      [-2, 4, 0, 2],
      [1000, 1, 8, 1],
    ]) {
      expect(field.velocityAt(x, y).x).toBeCloseTo(linear(closestX, closestY).x, 5)
      expect(field.velocityAt(x, y).y).toBeCloseTo(linear(closestX, closestY).y, 5)
    }
  })

  it('works with few points, or all of them on one line', () => {
    expect(new PointField([[3, 4, 1, 2]]).velocityAt(-7, 50)).toEqual({ x: 1, y: 2 })
    const two = new PointField(known([[0, 0], [2, 2]]))
    expectLinear(two, 0.5, 0.5)
    const line = new PointField(known([[3, 1], [0, 1], [5, 1], [1, 1]]))
    expectLinear(line, 4, 1)
    expect(line.velocityAt(4, 9).x).toBeCloseTo(linear(4, 1).x, 6)
  })

  it('says which point is wrong', () => {
    expect(() => new PointField([])).toThrow('at least one point')
    expect(() => new PointField([[0, 0, 1, 1], [1, 0, NaN, 0]])).toThrow('Point 1 must be four finite numbers')
    expect(() => new PointField([[0, 0, 1] as unknown as VelocityPoint])).toThrow('Point 0')
  })
})

describe('fitToCanvas', () => {
  // A domain of 4 by 2 that starts at (10, 20), on a canvas of 400 by 200: one unit is 100 pixels
  const settings = { domain: { x: 10, y: 20, width: 4, height: 2 }, size: { width: 400, height: 200 }, timePerFrame: 0.1 }

  it('scales positions and velocities, and flips the vertical axis', () => {
    const asked: number[][] = []
    const field = fitToCanvas({ velocityAt: (x, y) => (asked.push([x, y]), { x: 3, y: 2 }) }, settings)
    expect(field.velocityAt(150, 50)).toEqual({ x: 30, y: -20 })
    expect(field.velocityAt(0, 200)).toEqual({ x: 30, y: -20 })
    expect(asked).toEqual([
      [11.5, 21.5],
      [10, 20],
    ])
  })

  it('starts the domain at zero, and moves a changing flow on in its own time', () => {
    const steps: number[] = []
    const field = fitToCanvas(
      { velocityAt: (x, y) => ({ x, y }), advance: (dt) => steps.push(dt) },
      { ...settings, domain: { width: 4, height: 2 } },
    )
    expect(field.velocityAt(400, 200).x).toBeCloseTo(4 * 100 * 0.1, 10)
    field.advance?.(2)
    expect(steps[0]).toBeCloseTo(0.2, 10)
  })

  it('works with a flow that does not change', () => {
    expect(() => fitToCanvas({ velocityAt: () => ({ x: 1, y: 0 }) }, settings).advance?.(1)).not.toThrow()
  })
})
