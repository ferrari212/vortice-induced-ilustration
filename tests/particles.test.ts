import { describe, expect, it } from 'vitest'
import { ParticleSystem, type ParticleSettings } from '../src/particles.js'
import type { Scene, VelocityField } from '../src/velocityField.js'
import { seededRandom } from './helpers.js'

const wind: VelocityField = { velocityAt: () => ({ x: 2, y: 0 }) }

function createSystem(scene: Partial<Scene>, settings: Partial<ParticleSettings> = {}): ParticleSystem {
  return new ParticleSystem(
    { field: wind, inlet: () => ({ x: 0, y: 5 }), isOutside: (x) => x > 100, ...scene },
    { count: 10, colors: ['red'], emissionRate: 1, integrator: 'euler', maxAge: Infinity, random: seededRandom(1), ...settings },
  )
}

describe('ParticleSystem', () => {
  it('lets particles in one by one when the scene has no seed', () => {
    const system = createSystem({})
    expect(system.particles).toHaveLength(0)
    system.step(1)
    expect(system.particles).toHaveLength(1)
    for (let i = 0; i < 50; i++) system.step(1)
    expect(system.particles).toHaveLength(10)
  })

  it('lets particles in at the same rate on faster displays', () => {
    const system = createSystem({})
    for (let i = 0; i < 8; i++) system.step(0.5)
    expect(system.particles).toHaveLength(4)
  })

  it('places all particles at the start when the scene has a seed', () => {
    const system = createSystem({ seed: (random) => ({ x: random() * 100, y: 0 }) })
    expect(system.particles).toHaveLength(10)
  })

  it('moves particles with the flow and reports their speed', () => {
    const system = createSystem({ seed: () => ({ x: 10, y: 5 }) }, { count: 1 })
    system.step(1.5)
    expect(system.particles[0]).toMatchObject({ x: 13, y: 5, previousX: 10, previousY: 5, speed: 2 })
  })

  it('returns particles to the inlet without a line across the picture', () => {
    const system = createSystem({ seed: () => ({ x: 99, y: 50 }) }, { count: 1 })
    system.step(1)
    expect(system.particles[0]).toMatchObject({ x: 0, y: 5, previousX: 0, previousY: 5 })
  })

  it('moves particles elsewhere when their time is up', () => {
    const still: VelocityField = { velocityAt: () => ({ x: 0, y: 0 }) }
    let placed = 0
    const seed = () => ({ x: ++placed, y: 0 })
    const system = createSystem({ field: still, seed }, { count: 5, maxAge: 20 })
    for (let i = 0; i < 21; i++) system.step(1)
    expect(placed).toBeGreaterThanOrEqual(10)
  })

  it('stays closer to a circular path with the midpoint method', () => {
    const rotation: VelocityField = { velocityAt: (x, y) => ({ x: -y * 0.1, y: x * 0.1 }) }
    const driftOf = (integrator: 'euler' | 'midpoint') => {
      const scene = { field: rotation, seed: () => ({ x: 50, y: 0 }), isOutside: () => false }
      const system = createSystem(scene, { count: 1, integrator })
      for (let i = 0; i < 63; i++) system.step(1)
      const [{ x, y }] = system.particles
      return Math.abs(Math.sqrt(x * x + y * y) - 50)
    }
    expect(driftOf('euler')).toBeGreaterThan(10)
    expect(driftOf('midpoint')).toBeLessThan(0.1)
  })

  it('refuses an empty list of colours with a clear message', () => {
    expect(() => createSystem({ seed: () => ({ x: 0, y: 0 }) }, { colors: [] })).toThrow(/at least one/)
  })
})
