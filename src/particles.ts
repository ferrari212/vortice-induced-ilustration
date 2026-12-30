import { pickRandom, type RandomSource } from './math.js'
import type { Scene, Vec2 } from './velocityField.js'

/** A tracer: it is carried by the flow and does not affect it. */
export interface Particle extends Vec2 {
  /** Its position before the last step. Equal to its position when it has just entered. */
  previousX: number
  previousY: number
  /** Its speed in the last step, in pixels per frame. */
  speed: number
  /** Its own colour, picked when it was created. */
  color: string
  /** The frames left before it is moved elsewhere. */
  life: number
}

/**
 * How particles are moved.
 * - `euler`: one velocity lookup per step. Fast, and particles drift slightly outwards on curved paths.
 * - `midpoint`: two lookups per step. More accurate on curved paths and near solids.
 */
export type Integrator = 'euler' | 'midpoint'

/** The settings of a {@link ParticleSystem}. */
export interface ParticleSettings {
  /** The largest number of particles. */
  count: number
  /** The colours to pick from. */
  colors: readonly string[]
  /** How many particles enter per frame while there are fewer than `count`. */
  emissionRate: number
  integrator: Integrator
  /**
   * The longest time a particle is followed, in frames. A particle that runs out of time is placed
   * elsewhere, so that particles do not pile up where the flow is slow. `Infinity` turns this off.
   */
  maxAge: number
  random: RandomSource
}

/** Moves particles through a {@link Scene} and brings back the ones that leave. */
export class ParticleSystem {
  readonly particles: Particle[] = []
  private pendingEmission = 0

  constructor(
    private readonly scene: Scene,
    private readonly settings: ParticleSettings,
  ) {
    if (scene.seed) while (this.particles.length < settings.count) this.add(scene.seed(settings.random))
  }

  /**
   * Moves the flow and all particles forward.
   * @param dt - The time step in frames of 1/60 s
   */
  step(dt: number): void {
    this.emit(dt)
    this.scene.field.advance?.(dt)
    for (const particle of this.particles) this.move(particle, dt)
  }

  private emit(dt: number): void {
    const missing = this.settings.count - this.particles.length
    if (missing <= 0) return
    this.pendingEmission += this.settings.emissionRate * dt
    const entering = Math.min(missing, Math.floor(this.pendingEmission))
    this.pendingEmission -= entering
    for (let i = 0; i < entering; i++) this.add(this.scene.inlet(this.settings.random))
  }

  private add({ x, y }: Vec2): void {
    const color = pickRandom(this.settings.colors, this.settings.random)
    // Lifetimes start spread out, so that particles are not all moved at the same moment
    this.particles.push({ x, y, previousX: x, previousY: y, speed: 0, color, life: this.newLife() })
  }

  private move(particle: Particle, dt: number): void {
    const { field } = this.scene
    let velocity = field.velocityAt(particle.x, particle.y)
    if (this.settings.integrator === 'midpoint') {
      velocity = field.velocityAt(particle.x + (velocity.x * dt) / 2, particle.y + (velocity.y * dt) / 2)
    }
    particle.previousX = particle.x
    particle.previousY = particle.y
    particle.x += velocity.x * dt
    particle.y += velocity.y * dt
    particle.speed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y)
    particle.life -= dt

    if (this.scene.isOutside(particle.x, particle.y)) this.place(particle, this.scene.inlet(this.settings.random))
    else if (particle.life <= 0) {
      this.place(particle, (this.scene.seed ?? this.scene.inlet).call(this.scene, this.settings.random))
    }
  }

  private place(particle: Particle, { x, y }: Vec2): void {
    particle.x = particle.previousX = x
    particle.y = particle.previousY = y
    particle.life = this.newLife()
  }

  private newLife(): number {
    const { maxAge, random } = this.settings
    return Number.isFinite(maxAge) ? maxAge * (0.25 + 0.75 * random()) : Infinity
  }
}
