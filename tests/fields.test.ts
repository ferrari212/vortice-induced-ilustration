import { describe, expect, it } from 'vitest'
import { CylinderFlow } from '../src/fields/cylinderFlow.js'
import { VortexStreet } from '../src/fields/vortexStreet.js'

const cylinder = { x: 200, y: 100, radius: 40 }

describe('CylinderFlow', () => {
  const flow = new CylinderFlow(cylinder, 3)

  it('does not cross the surface of the cylinder', () => {
    for (let angle = 0; angle < 2 * Math.PI; angle += 0.1) {
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
      const { x, y } = flow.velocityAt(cylinder.x + cylinder.radius * cos, cylinder.y + cylinder.radius * sin)
      expect(x * cos + y * sin).toBeCloseTo(0, 10)
    }
  })

  it('is twice as fast at the top and bottom, and stands still at the front and back', () => {
    expect(flow.velocityAt(200, 60).x).toBeCloseTo(6, 10)
    expect(flow.velocityAt(200, 140).x).toBeCloseTo(6, 10)
    expect(flow.velocityAt(160, 100).x).toBeCloseTo(0, 10)
    expect(flow.velocityAt(240, 100).x).toBeCloseTo(0, 10)
  })

  it('approaches the free stream far away', () => {
    const { x, y } = flow.velocityAt(200, 1e6)
    expect(x).toBeCloseTo(3, 6)
    expect(y).toBeCloseTo(0, 6)
  })

  it('never throws particles away, not even at the centre', () => {
    for (let distance = 0; distance < 40; distance += 0.5) {
      const { x, y } = flow.velocityAt(cylinder.x + distance, cylinder.y + distance / 3)
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(5 * flow.freeStream)
    }
  })
})

describe('VortexStreet', () => {
  const create = () => new VortexStreet({ cylinder, freeStream: 2, length: 800 })

  it('sheds vortices from alternating sides, turning in opposite ways', () => {
    const street = create()
    for (let i = 0; i < 500; i++) street.advance(1)
    const { vortices } = street
    expect(vortices.length).toBeGreaterThan(4)
    vortices.forEach((vortex, i) => {
      expect(vortex.sign).toBe(i % 2 === 0 ? -1 : 1)
      expect(vortex.y).toBe(cylinder.y - cylinder.radius * vortex.sign)
      expect(Math.sign(vortex.circulation)).toBe(vortex.sign)
    })
  })

  it('sheds a vortex each time the last one has travelled a fifth of the length', () => {
    const street = create()
    expect(street.vortices).toHaveLength(1)
    for (let i = 0; i < 500; i++) street.advance(1)
    const spacings = street.vortices.slice(1).map((vortex, i) => street.vortices[i].x - vortex.x)
    for (const spacing of spacings) expect(spacing).toBeCloseTo(160, -1)
  })

  it('drops vortices that are far away, so that their number stays limited', () => {
    const street = create()
    for (let i = 0; i < 20000; i++) street.advance(1)
    expect(street.vortices.length).toBeLessThan(15)
    expect(Math.max(...street.vortices.map(({ x }) => x))).toBeLessThanOrEqual(1600)
  })

  it('is strongest a quarter of the length behind the cylinder', () => {
    const street = create()
    const first = street.vortices[0]
    let strongest = { x: 0, circulation: 0 }
    for (let i = 0; i < 600; i++) {
      street.advance(1)
      if (Math.abs(first.circulation) > strongest.circulation) {
        strongest = { x: first.x, circulation: Math.abs(first.circulation) }
      }
    }
    expect(strongest.x - (cylinder.x + 0.5 * cylinder.radius)).toBeCloseTo(200, 0)
    expect(strongest.circulation).toBeCloseTo(8 * cylinder.radius, 6)
  })

  it('moves the same distance in many small steps as in a few large ones', () => {
    const [small, large] = [create(), create()]
    for (let i = 0; i < 400; i++) small.advance(0.5)
    for (let i = 0; i < 200; i++) large.advance(1)
    expect(small.vortices).toHaveLength(large.vortices.length)
    expect(small.vortices[0].x).toBeCloseTo(large.vortices[0].x, 6)
  })
})
