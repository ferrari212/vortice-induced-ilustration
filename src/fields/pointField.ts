import { Triangulation } from '../triangulation.js'
import type { Vec2, VelocityField } from '../velocityField.js'

/** The velocity `u`, `v` known at the position `x`, `y`. */
export type VelocityPoint = readonly [x: number, y: number, u: number, v: number]

/**
 * A flow known at a number of points, such as measurements or the result of a solver. The points can lie
 * anywhere, in any order: they need no grid and no equal spacing.
 *
 * The points are joined into triangles, and the velocity changes linearly within each. So it matches the
 * points, and is never higher than at the points around. Beyond the outer points, the closest velocity on
 * their outline counts.
 *
 * A gap in the points is filled in from its edges. To keep the flow out of a solid, give points with zero
 * velocity on its surface.
 *
 * Positions and velocities keep the units of the points. Use {@link fitToCanvas} to draw them.
 *
 * @example
 * ```ts
 * const field = new PointField([
 *   [0, 0, 1, 0],
 *   [4, 0.5, 2, 0.3],
 *   [1.5, 2, 1, -0.2],
 * ])
 * ```
 */
export class PointField implements VelocityField {
  private readonly triangulation: Triangulation
  private readonly u: Float64Array
  private readonly v: Float64Array

  /** @throws RangeError when there are no points, or when one is not four finite numbers */
  constructor(points: readonly VelocityPoint[]) {
    if (points.length === 0) throw new RangeError('PointField needs at least one point.')
    points.forEach((point, index) => {
      for (let i = 0; i < 4; i++) {
        if (!Number.isFinite(point[i])) {
          throw new RangeError(`Point ${index} must be four finite numbers [x, y, u, v], but it is [${point.join(', ')}].`)
        }
      }
    })
    const column = (i: 0 | 1 | 2 | 3) => Float64Array.from(points, (point) => point[i])
    this.triangulation = new Triangulation(column(0), column(1))
    this.u = column(2)
    this.v = column(3)
  }

  velocityAt(x: number, y: number): Vec2 {
    const { u, v } = this
    const { points, weights } = this.triangulation.at(x, y)
    const average = (values: Float64Array) =>
      weights[0] * values[points[0]] + weights[1] * values[points[1]] + weights[2] * values[points[2]]
    return { x: average(u), y: average(v) }
  }
}
