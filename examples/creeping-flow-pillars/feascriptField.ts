import type { Size, Vec2, VelocityField } from '../../src/index.js'

/** A solved flow, sampled on a regular grid of points. Rows go from the bottom of the channel to the top. */
export interface SampledFlow {
  columns: number
  rows: number
  /** The size of the domain, in the units of the solver. */
  width: number
  height: number
  /** The velocity at each point, row by row, in the units of the solver. Zero inside solids. */
  u: Float32Array
  v: Float32Array
  /** The highest speed of the solution. */
  maxSpeed: number
}

/**
 * The converter between FEAScript and the library: it turns a sampled solution into the
 * {@link VelocityField} that the library draws.
 *
 * It does three things:
 * 1. finds the velocity between the grid points, by bilinear interpolation;
 * 2. scales lengths from solver units to canvas pixels, and time to frames;
 * 3. flips the vertical axis, which points up in the solver and down on a canvas.
 */
export class FeascriptField implements VelocityField {
  /** Multiplies a solver speed to give pixels per frame. */
  readonly pixelsPerFrame: number
  private readonly scaleX: number
  private readonly scaleY: number

  /**
   * @param flow - The sampled solution
   * @param size - The canvas size, in pixels
   * @param timePerFrame - How much solver time passes in each frame. Higher values play faster
   */
  constructor(
    private readonly flow: SampledFlow,
    private readonly size: Size,
    timePerFrame: number,
  ) {
    this.scaleX = (size.width / flow.width) * timePerFrame
    this.scaleY = (size.height / flow.height) * timePerFrame
    this.pixelsPerFrame = this.scaleX
  }

  velocityAt(x: number, y: number): Vec2 {
    const { columns, rows, u, v } = this.flow
    // Points beyond the edges use the velocity at the edge, so that particles can leave through the outlet
    const column = clamp((x / this.size.width) * (columns - 1), columns - 1)
    const row = clamp((1 - y / this.size.height) * (rows - 1), rows - 1)
    const left = Math.min(Math.floor(column), columns - 2)
    const bottom = Math.min(Math.floor(row), rows - 2)
    const tx = column - left
    const ty = row - bottom
    const index = bottom * columns + left
    const interpolate = (values: Float32Array) =>
      (1 - ty) * ((1 - tx) * values[index] + tx * values[index + 1]) +
      ty * ((1 - tx) * values[index + columns] + tx * values[index + columns + 1])
    return { x: interpolate(u) * this.scaleX, y: -interpolate(v) * this.scaleY }
  }
}

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max)
}
