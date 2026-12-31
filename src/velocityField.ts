import type { RandomSource } from './math.js'

/** A position or a velocity on the canvas. `x` grows to the right and `y` grows downwards. */
export interface Vec2 {
  x: number
  y: number
}

/** The drawing area, in CSS pixels. */
export interface Size {
  width: number
  height: number
}

/**
 * The only thing the library needs to know about a flow: its velocity at any point.
 *
 * Positions are canvas pixels and velocities are pixels per frame, where one frame is 1/60 s.
 * Where the numbers come from (a formula, a solver, a file, measurements) is up to you.
 *
 * @example A uniform wind blowing to the right
 * ```ts
 * const wind: VelocityField = { velocityAt: () => ({ x: 2, y: 0 }) }
 * ```
 */
export interface VelocityField {
  /** The velocity at a point. It must return finite numbers for every point, also inside obstacles. */
  velocityAt(x: number, y: number): Vec2
  /**
   * Moves the flow forward in time. Leave it out for a steady flow.
   * @param dt - The time step in frames of 1/60 s
   */
  advance?(dt: number): void
}

/** A solid circle, drawn on top of the particles. */
export interface CircleObstacle extends Vec2 {
  radius: number
}

/** A flow together with the rules for where particles enter and leave it. */
export interface Scene {
  field: VelocityField
  /** Solids to draw. They are only drawn: keeping the flow out of them is the job of the field. */
  obstacles?: readonly CircleObstacle[]
  /** Picks the point where a particle enters the flow, at first or after it left. */
  inlet(random: RandomSource): Vec2
  /**
   * Picks a point anywhere in the flow. When given, all particles are placed with it at the start.
   * When left out, the canvas starts empty and particles enter through {@link Scene.inlet} over time.
   */
  seed?(random: RandomSource): Vec2
  /** Tells whether a particle has left the flow and must enter again. */
  isOutside(x: number, y: number): boolean
}

/** Builds the scene for a canvas size. It runs again whenever the canvas is resized. */
export type SceneFactory = (size: Size) => Scene
