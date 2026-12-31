import { directionTo, polarToCartesian } from '../math.js'
import type { CircleObstacle, Vec2, VelocityField } from '../velocityField.js'
import { CylinderFlow } from './cylinderFlow.js'

/** How far a vortex travels before the next one is shed, as a part of the street length. */
const SHEDDING_DISTANCE = 0.2
/** Where a vortex is strongest, as a part of the street length. */
const PEAK_DISTANCE = 0.25
/** Vortices are dropped after this many street lengths. */
const REMOVAL_DISTANCE = 2
/** The slow pull towards each vortex, as a part of its swirl. It keeps particles near the vortex. */
const INWARD_PULL = 0.01

/** One vortex of a {@link VortexStreet}. */
export interface Vortex extends Vec2 {
  /** The side it is shed from and the way it turns: 1 or -1. */
  readonly sign: 1 | -1
  /** Its strength now. The swirl speed at a distance `d` is `circulation / d`. */
  circulation: number
  /** Whether the next vortex has already been shed behind it. */
  hasSuccessor: boolean
}

/** The settings of a {@link VortexStreet}. */
export interface VortexStreetSettings {
  /** The cylinder that sheds the vortices, in canvas pixels. */
  cylinder: CircleObstacle
  /** The speed far from the cylinder, in pixels per frame. */
  freeStream: number
  /** The length that sets the vortex spacing and growth, in pixels. Usually the canvas width. */
  length: number
  /** The peak strength of a vortex, in cylinder radii. The default is 8. */
  circulationFactor?: number
}

/**
 * A look-alike of a Kármán vortex street: the flow of {@link CylinderFlow} plus vortices that leave the
 * cylinder from alternating sides.
 *
 * **This is mock-up data, not a simulation.** The formulas are tuned to look right. The shedding
 * rhythm is prescribed and does not come from the Navier-Stokes equations.
 */
export class VortexStreet implements VelocityField {
  /** The vortices now in the flow, oldest first. */
  readonly vortices: Vortex[] = []
  private readonly base: CylinderFlow
  private readonly peakCirculation: number
  private readonly originX: number
  private shedCount = 0

  constructor(private readonly settings: VortexStreetSettings) {
    const { cylinder, freeStream, circulationFactor = 8 } = settings
    this.base = new CylinderFlow(cylinder, freeStream)
    this.peakCirculation = circulationFactor * cylinder.radius
    this.originX = cylinder.x + 0.5 * cylinder.radius
    this.shed(1)
  }

  velocityAt(x: number, y: number): Vec2 {
    const velocity = this.base.velocityAt(x, y)
    for (const vortex of this.vortices) {
      const direction = directionTo(vortex.x, vortex.y, x, y)
      const swirl = vortex.circulation / direction.distance
      const added = polarToCartesian(-INWARD_PULL * Math.abs(swirl), swirl, direction)
      velocity.x += added.x
      velocity.y += added.y
    }
    return velocity
  }

  advance(dt: number): void {
    for (const vortex of this.vortices) this.move(vortex, dt)
    while (this.vortices.length > 0 && this.vortices[0].x > REMOVAL_DISTANCE * this.settings.length) {
      this.vortices.shift()
    }
    const newest = this.vortices.at(-1)
    if (!newest || (!newest.hasSuccessor && this.travelled(newest) > SHEDDING_DISTANCE)) {
      if (newest) newest.hasSuccessor = true
      this.shed(dt)
    }
  }

  private shed(dt: number): void {
    const { cylinder } = this.settings
    const sign = this.shedCount++ % 2 === 0 ? -1 : 1
    const vortex: Vortex = {
      x: this.originX,
      y: cylinder.y - cylinder.radius * sign,
      sign,
      circulation: 0,
      hasSuccessor: false,
    }
    this.move(vortex, dt)
    this.vortices.push(vortex)
  }

  private move(vortex: Vortex, dt: number): void {
    vortex.x += this.settings.freeStream * dt
    const travelled = this.travelled(vortex)
    // Zero at the cylinder, 1 at PEAK_DISTANCE, then a slow decay
    const growth = travelled / (travelled + PEAK_DISTANCE) ** 2
    vortex.circulation = this.peakCirculation * vortex.sign * growth
  }

  private travelled(vortex: Vortex): number {
    return (vortex.x - this.originX) / this.settings.length
  }
}
