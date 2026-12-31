import type { Vec2 } from './velocityField.js'

/** A function that returns a number from 0 (included) to 1 (excluded), such as `Math.random`. */
export type RandomSource = () => number

/** A random whole number from `min` to `max`, both included. */
export function randomInteger(min: number, max: number, random: RandomSource): number {
  return Math.floor(random() * (max - min + 1) + min)
}

/** A random item of a list. A list with one item does not use up a random number. */
export function pickRandom<T>(items: readonly T[], random: RandomSource): T {
  if (items.length === 0) throw new RangeError('pickRandom needs at least one item.')
  return items.length === 1 ? items[0] : items[Math.floor(random() * items.length)]
}

/** The direction and distance from one point to another. */
export interface Direction {
  cos: number
  sin: number
  distance: number
}

/**
 * The direction and distance from an origin to a point. The distance is never below 1 pixel, so that
 * dividing by it is always safe. At the origin itself the direction is to the right.
 */
export function directionTo(originX: number, originY: number, x: number, y: number): Direction {
  const dx = x - originX
  const dy = y - originY
  const distance = Math.sqrt(dx * dx + dy * dy)
  if (distance === 0) return { cos: 1, sin: 0, distance: 1 }
  return { cos: dx / distance, sin: dy / distance, distance: Math.max(1, distance) }
}

/** Turns a velocity given as radial and tangential parts into its x and y parts. */
export function polarToCartesian(radial: number, tangential: number, { cos, sin }: Direction): Vec2 {
  return { x: cos * radial - sin * tangential, y: sin * radial + cos * tangential }
}
