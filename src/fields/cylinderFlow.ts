import { directionTo, polarToCartesian } from '../math.js'
import type { CircleObstacle, Vec2, VelocityField } from '../velocityField.js'

/**
 * The formula grows without limit towards the centre of the cylinder, where there is no real flow. Closer
 * than this part of the radius it stops growing, or stray particles would be thrown thousands of pixels away.
 */
const INNER_LIMIT = 0.5

/**
 * Ideal (potential) flow from left to right around a circular cylinder. The flow does not cross the
 * surface, is twice the stream speed at the top and bottom, and has no wake.
 */
export class CylinderFlow implements VelocityField {
  /**
   * @param cylinder - The cylinder, in canvas pixels
   * @param freeStream - The speed far from the cylinder, in pixels per frame
   */
  constructor(
    readonly cylinder: CircleObstacle,
    readonly freeStream: number,
  ) {}

  velocityAt(x: number, y: number): Vec2 {
    const direction = directionTo(this.cylinder.x, this.cylinder.y, x, y)
    const { radius } = this.cylinder
    const alpha = (radius / Math.max(direction.distance, INNER_LIMIT * radius)) ** 2
    const radial = this.freeStream * (1 - alpha) * direction.cos
    const tangential = -this.freeStream * (1 + alpha) * direction.sin
    return polarToCartesian(radial, tangential, direction)
  }
}
