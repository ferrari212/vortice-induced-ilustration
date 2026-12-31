import type { Size, VelocityField } from './velocityField.js'

/** The part of a flow to show, in the units of its data. */
export interface Domain {
  /** The left edge. The default is 0. */
  x?: number
  /** The bottom edge. The default is 0. */
  y?: number
  width: number
  height: number
}

/** The settings of {@link fitToCanvas}. */
export interface FitSettings {
  /** The part of the flow that fills the canvas. Give both the same shape, or the picture is stretched. */
  domain: Domain
  /** The canvas size, as a scene gets it. */
  size: Size
  /** How much time of the data passes in each frame of 1/60 s. Higher values play faster. */
  timePerFrame: number
}

/**
 * Turns a flow in its own units, with `y` pointing up, into one the library can draw: in canvas pixels per
 * frame, with `y` pointing down.
 *
 * @example
 * ```ts
 * const channel = new PointField(points)
 * const scene: SceneFactory = (size) => ({
 *   field: fitToCanvas(channel, { domain: { width: 8, height: 2 }, size, timePerFrame: 0.01 }),
 *   inlet: (random) => ({ x: 0, y: random() * size.height }),
 *   isOutside: (x) => x > size.width,
 * })
 * ```
 */
export function fitToCanvas(field: VelocityField, { domain, size, timePerFrame }: FitSettings): VelocityField {
  const { x: left = 0, y: bottom = 0 } = domain
  const scaleX = size.width / domain.width
  const scaleY = size.height / domain.height
  return {
    velocityAt: (x, y) => {
      const velocity = field.velocityAt(left + x / scaleX, bottom + (size.height - y) / scaleY)
      return { x: velocity.x * scaleX * timePerFrame, y: -velocity.y * scaleY * timePerFrame }
    },
    advance: (dt) => field.advance?.(dt * timePerFrame),
  }
}
