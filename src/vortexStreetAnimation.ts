import { VortexStreet } from './fields/vortexStreet.js'
import { createFlowAnimation, type FlowAnimation, type FlowAnimationOptions } from './flowAnimation.js'
import { randomInteger } from './math.js'
import type { SceneFactory, Size } from './velocityField.js'

/** How far outside the canvas particles may start, in pixels. */
const SEED_MARGIN = 100
/** Particles leave the flow this many canvas widths from the left edge. */
const OUTLET = 1.1
/** Half the height of the inlet in front of the cylinder, in cylinder radii. */
const INLET_HALF_HEIGHT = 1.5

/** The options of {@link vortexStreetScene}. */
export interface VortexStreetOptions {
  /** The cylinder radius, in pixels. The default is 1/32 of the canvas width. */
  radius?: number | ((size: Size) => number)
  /** The speed far from the cylinder, in pixels per frame. The default is 1/1000 of the canvas width, at least 1. */
  freeStream?: number | ((size: Size) => number)
  /** The peak strength of a vortex, in cylinder radii. The default is 8. */
  circulationFactor?: number
  /**
   * Where particles start.
   * - `inlet` (default): the canvas starts empty and particles enter in front of the cylinder, like smoke.
   * - `domain`: particles fill the whole canvas from the start.
   */
  seeding?: 'inlet' | 'domain'
}

/** The options of {@link createVortexStreet}: those of the flow and those of the animation. */
export type VortexStreetAnimationOptions = VortexStreetOptions & Omit<FlowAnimationOptions, 'scene'>

/**
 * Builds the scene of a vortex street behind a cylinder, for {@link createFlowAnimation}. The flow is
 * mock-up data: see {@link VortexStreet}.
 */
export function vortexStreetScene(options: VortexStreetOptions = {}): SceneFactory {
  const { radius = defaultRadius, freeStream = defaultFreeStream, circulationFactor, seeding = 'inlet' } = options
  return (size) => {
    const { width, height } = size
    const cylinder = {
      x: width / 4,
      y: height / 2,
      radius: typeof radius === 'function' ? radius(size) : radius,
    }
    const field = new VortexStreet({
      cylinder,
      freeStream: typeof freeStream === 'function' ? freeStream(size) : freeStream,
      length: width,
      circulationFactor,
    })
    const isOutside = (x: number) => x > OUTLET * width
    if (seeding === 'domain') {
      return {
        field,
        obstacles: [cylinder],
        isOutside,
        inlet: (random) => ({ x: 0, y: randomInteger(0, height, random) }),
        seed: (random) => ({
          x: randomInteger(-SEED_MARGIN, OUTLET * width, random),
          y: randomInteger(-SEED_MARGIN, height + SEED_MARGIN, random),
        }),
      }
    }
    const halfHeight = INLET_HALF_HEIGHT * cylinder.radius
    return {
      field,
      obstacles: [cylinder],
      isOutside,
      inlet: (random) => ({ x: 0, y: randomInteger(cylinder.y - halfHeight, cylinder.y + halfHeight, random) }),
    }
  }
}

/**
 * Animates a vortex street behind a cylinder. This is the quickest way to use the library.
 *
 * The flow is mock-up data, tuned to look like a Kármán vortex street. It is not a simulation result.
 *
 * @example
 * ```ts
 * const animation = createVortexStreet(document.querySelector('canvas')!, {
 *   colors: ['#A60D0D'],
 *   background: '#DCE8F2',
 * })
 * ```
 */
export function createVortexStreet(
  canvas: HTMLCanvasElement,
  options: VortexStreetAnimationOptions = {},
): FlowAnimation {
  const { radius, freeStream, circulationFactor, seeding, ...animationOptions } = options
  return createFlowAnimation(canvas, {
    // The time the stream takes to cross the canvas, so that a still picture shows the whole street
    stillFrameSteps: (size) => {
      const speed = typeof freeStream === 'function' ? freeStream(size) : (freeStream ?? defaultFreeStream(size))
      return Math.min(3000, size.width / Math.max(speed, 0.1))
    },
    ...animationOptions,
    scene: vortexStreetScene({ radius, freeStream, circulationFactor, seeding }),
  })
}

function defaultRadius({ width }: Size): number {
  return width / 32
}

function defaultFreeStream({ width }: Size): number {
  return Math.max(1, width / 1000)
}
