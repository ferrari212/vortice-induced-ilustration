import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { RandomSource } from '../src/math.js'
import { ParticleSystem } from '../src/particles.js'
import { vortexStreetScene, type VortexStreetOptions } from '../src/vortexStreetAnimation.js'
import { seededRandom } from './helpers.js'

interface OriginalParticle {
  x: number
  y: number
  vx: number
  vy: number
}

/**
 * The two intended differences in the formulas. The originals divide by the distance to the cylinder centre and
 * to each vortex even when it is almost zero, which throws particles thousands of pixels away. The library has a
 * smallest distance for both. The same limits are put into the originals here, so that all the rest is compared.
 */
const LIMITS: Record<string, [original: string, limited: string][]> = {
  'website_index.js': [
    ['Math.max(\n      1,\n      distance(circle.x', 'Math.max(\n      circle.radius / 2,\n      distance(circle.x'],
  ],
  'canvas_flow.js': [],
  'canvas_flow_streamline.js': [],
}
for (const file of ['canvas_flow.js', 'canvas_flow_streamline.js']) {
  const toCentre = 'distance(circle.x, circle.y, this.x, this.y)'
  const toVortex = 'distance(vortices[i].x, vortices[i].y, this.x, this.y)'
  LIMITS[file].push(
    [`this.distance = ${toCentre}`, `this.distance = Math.max(circle.radius / 2, ${toCentre})`],
    [`localcirculation / ${toVortex}`, `localcirculation / Math.max(1, ${toVortex})`],
  )
}

/** Runs an original script in a pretend browser. The first frame has been drawn when this returns. */
function runOriginal(file: string, width: number, height: number, random: RandomSource) {
  let source = readFileSync(new URL(`./original/${file}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  for (const [original, limited] of LIMITS[file]) {
    if (!source.includes(original)) throw new Error('The original script has changed.')
    source = source.replace(original, limited)
  }
  const expose = 'expose(() => particles);'
  if (file === 'website_index.js') {
    const end = '  init();\n  syncAnimation();\n}'
    if (!source.includes(end)) throw new Error('The original script has changed.')
    source = source.replace(end, `  init();\n  syncAnimation();\n  ${expose}\n}`)
  } else source += expose

  const methods = ['beginPath', 'closePath', 'arc', 'moveTo', 'lineTo', 'fill', 'stroke', 'fillRect']
  const drawing = Object.fromEntries(methods.map((method) => [method, () => undefined]))
  const element = {
    ...{ clientWidth: width, clientHeight: height, width, height, dataset: {}, textContent: '' },
    getContext: () => drawing,
    addEventListener: () => undefined,
    setAttribute: () => undefined,
  }
  class Observer {
    observe() {}
  }
  let nextFrame = () => undefined as void
  let particles: () => OriginalParticle[] = () => []
  const math = Object.create(Math, { random: { value: random } })
  const browser = {
    document: { querySelector: () => element, addEventListener: () => undefined, hidden: false },
    innerWidth: width,
    innerHeight: height,
    addEventListener: () => undefined,
    requestAnimationFrame: (callback: () => void) => (nextFrame = callback),
    cancelAnimationFrame: () => undefined,
    matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
    IntersectionObserver: Observer,
    ResizeObserver: Observer,
    Math: math,
    expose: (get: () => OriginalParticle[]) => (particles = get),
  }
  new Function(...Object.keys(browser), source)(...Object.values(browser))
  return { step: () => nextFrame(), particles: () => particles() }
}

/** Checks that every particle of the library stays where the original script puts it. */
function expectSamePaths(
  file: string,
  size: { width: number; height: number },
  options: VortexStreetOptions,
  count: number,
  colors: string[],
  frames: number,
): void {
  const original = runOriginal(file, size.width, size.height, seededRandom(7))
  const random = seededRandom(7)
  const system = new ParticleSystem(vortexStreetScene(options)(size), {
    ...{ count, colors, random },
    emissionRate: 1,
    integrator: 'euler',
    maxAge: Infinity,
  })
  for (let frame = 1; frame <= frames; frame++) {
    const before = system.particles.map(({ x, y }) => ({ x, y }))
    if (frame > 1) original.step()
    system.step(1)
    const expected = original.particles()
    if (system.particles.length !== expected.length) {
      throw new Error(`Frame ${frame}: ${system.particles.length} particles instead of ${expected.length}`)
    }
    system.particles.forEach(({ x, y }, i) => {
      const difference = Math.max(Math.abs(x - expected[i].x), Math.abs(y - expected[i].y))
      if (difference < 1e-3) return
      const [from, to, wanted] = [before[i], { x, y }, expected[i]].map(({ x, y }) => `(${x}, ${y})`)
      throw new Error(`Frame ${frame}, particle ${i}: moved from ${from} to ${to} instead of ${wanted}`)
    })
  }
}

describe('the library compared with the original scripts', () => {
  it('moves particles like canvas_flow_streamline.js', () => {
    const colors = ['1', '2', '3', '4', '5']
    expectSamePaths('canvas_flow_streamline.js', { width: 1600, height: 900 }, {}, 2000, colors, 1500)
  })

  it('moves particles like the copy on shiptodata.com', () => {
    const options: VortexStreetOptions = {
      radius: ({ width }) => Math.min(28, width * 0.065),
      freeStream: 1,
      seeding: 'domain',
    }
    expectSamePaths('website_index.js', { width: 700, height: 320 }, options, 240, ['#A60D0D'], 3000)
  })

  it('has the velocities of canvas_flow.js', () => {
    const size = { width: 1600, height: 900 }
    const original = runOriginal('canvas_flow.js', size.width, size.height, seededRandom(3))
    const { field } = vortexStreetScene({ freeStream: size.width / 1000, circulationFactor: 10 })(size)
    field.advance!(1)
    let largestDifference = 0
    for (let frame = 0; frame < 700; frame++) {
      const compare = frame % 10 === 0
      const before = compare ? original.particles().map(({ x, y }) => ({ x, y })) : []
      original.step()
      field.advance!(1)
      if (!compare) continue
      original.particles().forEach(({ x, vx, vy }, i) => {
        if (x < before[i].x - size.width / 2) return // It left and came back in: vy has been reset
        const velocity = field.velocityAt(before[i].x, before[i].y)
        largestDifference = Math.max(largestDifference, Math.abs(vx - velocity.x), Math.abs(vy - velocity.y))
      })
    }
    expect(largestDifference).toBeLessThan(1e-9)
  })
})
