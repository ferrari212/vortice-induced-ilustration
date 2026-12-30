import type { RandomSource } from './math.js'
import { ParticleSystem, type Integrator, type Particle } from './particles.js'
import type { Scene, SceneFactory, Size } from './velocityField.js'

/** One frame of the reference display, in milliseconds. Speeds are given per frame of this length. */
const FRAME_DURATION = 1000 / 60
/** A longer pause between two frames counts as this many frames, so that particles never jump far. */
const LONGEST_STEP = 3
/**
 * The picture is faded after at least this many frames. On fast displays a fade at every frame would be
 * too faint for 8-bit colours: it would round to nothing, and traces would never disappear.
 */
const SHORTEST_FADE = 0.75

/** The state reported to {@link FlowAnimationOptions.onStateChange}. */
export interface FlowAnimationState {
  /** Whether the animation is paused, by the visitor, by `autoplay` or by the reduced-motion setting. */
  paused: boolean
  /** Whether frames are being drawn now. False while paused, off screen or in a hidden tab. */
  running: boolean
}

/** The options of {@link createFlowAnimation}. Only `scene` is required. */
export interface FlowAnimationOptions {
  /** Builds the flow for the current canvas size. */
  scene: SceneFactory
  /** The largest number of particles. The default is 2000. */
  particleCount?: number | ((size: Size) => number)
  /** How many particles enter per frame when the scene has no `seed`. The default is 1. */
  emissionRate?: number
  /** `dots` draws each particle as a circle, `trails` joins its last two positions. The default is `dots`. */
  draw?: 'dots' | 'trails'
  /** The radius of a dot or the width of a trail, in pixels. The default is 1. */
  particleSize?: number
  /** The colours particles are picked from. */
  colors?: readonly string[]
  /** Gives the colour of a particle at each frame, for example from its speed. It replaces `colors`. */
  colorOf?: (particle: Readonly<Particle>) => string
  /** The canvas background, as an opaque CSS colour. The default is white. */
  background?: string
  /** How much of the last picture is covered at each frame, from 0 to 1. Lower values leave longer traces. The default is 0.1. */
  fade?: number
  /** The colour of the obstacles, or `null` to leave them out. The default is black. */
  obstacleColor?: string | null
  /** How particles are moved. The default is `euler`. */
  integrator?: Integrator
  /** The longest time a particle is followed, in frames. The default is no limit. */
  maxAge?: number
  /** Whether to start by itself. The default is true. */
  autoplay?: boolean
  /** Whether to start paused for visitors who ask their system for less motion. The default is true. */
  respectReducedMotion?: boolean
  /**
   * How many frames to compute at once for the still picture shown when the animation is paused before
   * it ever ran, or is resized while paused. The default is 300.
   */
  stillFrameSteps?: number | ((size: Size) => number)
  /** Canvas pixels per CSS pixel. The default follows the display, up to 2. */
  pixelRatio?: number
  /** Called once at the start and whenever the animation pauses, resumes, starts or stops. */
  onStateChange?: (state: FlowAnimationState) => void
  /** The source of random numbers. The default is `Math.random`. */
  random?: RandomSource
}

/** The controls of a running animation. */
export interface FlowAnimation extends Readonly<FlowAnimationState> {
  /** Resumes. Nothing is drawn while the canvas is off screen or the tab is hidden. */
  play(): void
  /** Pauses and keeps the last picture. */
  pause(): void
  /** Pauses when playing and plays when paused. */
  toggle(): void
  /** Stops for good and removes all listeners. The canvas keeps its last picture. */
  destroy(): void
}

/**
 * Animates particles carried by a flow on a canvas.
 *
 * It follows the size of the canvas, stops while the canvas is off screen or the tab is hidden, and
 * runs at the same speed on every display. Give the canvas its size with CSS.
 *
 * @example
 * ```ts
 * const animation = createFlowAnimation(canvas, {
 *   scene: ({ width, height }) => ({
 *     field: { velocityAt: (x) => ({ x: 2, y: Math.sin(x / 40) }) },
 *     inlet: (random) => ({ x: 0, y: random() * height }),
 *     isOutside: (x) => x > width,
 *   }),
 * })
 * animation.pause()
 * ```
 * @throws Error when the browser cannot draw on the canvas
 */
export function createFlowAnimation(canvas: HTMLCanvasElement, options: FlowAnimationOptions): FlowAnimation {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This canvas has no 2D drawing context.')
  return new CanvasFlowAnimation(canvas, context, options)
}

class CanvasFlowAnimation implements FlowAnimation {
  paused: boolean
  running = false
  private size: Size = { width: 0, height: 0 }
  private scene: Scene | null = null
  private system: ParticleSystem | null = null
  private inView = true
  private destroyed = false
  private frameRequest = 0
  private lastFrameTime: number | null = null
  private framesSinceFade = 0
  private readonly cleanups: (() => void)[] = []

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly context: CanvasRenderingContext2D,
    private readonly options: FlowAnimationOptions,
  ) {
    const { autoplay = true, respectReducedMotion = true } = options
    this.paused = !autoplay
    if (respectReducedMotion) this.followReducedMotion(autoplay)
    this.followVisibility()
    this.resize()
    this.update(true)
  }

  play(): void {
    this.setPaused(false)
  }

  pause(): void {
    this.setPaused(true)
  }

  toggle(): void {
    this.setPaused(!this.paused)
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.update()
    for (const cleanup of this.cleanups) cleanup()
  }

  private setPaused(paused: boolean): void {
    if (this.destroyed || this.paused === paused) return
    this.paused = paused
    this.update(true)
  }

  private followReducedMotion(autoplay: boolean): void {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    if (query.matches) this.paused = true
    const onChange = (event: MediaQueryListEvent) => this.setPaused(event.matches || !autoplay)
    query.addEventListener('change', onChange)
    this.cleanups.push(() => query.removeEventListener('change', onChange))
  }

  private followVisibility(): void {
    const onVisibilityChange = () => this.update()
    document.addEventListener('visibilitychange', onVisibilityChange)

    const intersection = new IntersectionObserver((entries) => {
      this.inView = entries[entries.length - 1].isIntersecting
      this.update()
    })
    intersection.observe(this.canvas)

    const resize = new ResizeObserver(() => {
      this.resize()
      this.update()
    })
    resize.observe(this.canvas)

    this.cleanups.push(() => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      intersection.disconnect()
      resize.disconnect()
    })
  }

  /** Starts or stops drawing to match the state, and reports a change. */
  private update(pausedChanged = false): void {
    const running = !this.paused && !this.destroyed && this.inView && !document.hidden && this.system !== null
    const changed = running !== this.running
    this.running = running
    if (changed) {
      cancelAnimationFrame(this.frameRequest)
      this.lastFrameTime = null
      if (running) this.frameRequest = requestAnimationFrame(this.onFrame)
    }
    if (changed || pausedChanged) this.options.onStateChange?.({ paused: this.paused, running })
  }

  private readonly onFrame = (time: number): void => {
    const elapsed = this.lastFrameTime === null ? 1 : (time - this.lastFrameTime) / FRAME_DURATION
    this.lastFrameTime = time
    this.frameRequest = requestAnimationFrame(this.onFrame)
    this.step(Math.min(Math.max(elapsed, 0), LONGEST_STEP))
  }

  private step(dt: number): void {
    this.system?.step(dt)
    this.draw(dt)
  }

  /** Rebuilds the scene when the canvas has a new size. */
  private resize(): void {
    const { canvas, context, options } = this
    const size = { width: canvas.clientWidth, height: canvas.clientHeight }
    if (size.width === this.size.width && size.height === this.size.height) return
    this.size = size
    if (size.width === 0 || size.height === 0) {
      this.scene = this.system = null
      return
    }

    const pixelRatio = options.pixelRatio ?? Math.min(globalThis.devicePixelRatio || 1, 2)
    canvas.width = Math.round(size.width * pixelRatio)
    canvas.height = Math.round(size.height * pixelRatio)
    // Without a size in CSS the canvas would now grow with its pixels, again and again
    if (canvas.clientWidth !== size.width) canvas.style.width = `${size.width}px`
    if (canvas.clientHeight !== size.height) canvas.style.height = `${size.height}px`
    context.setTransform(canvas.width / size.width, 0, 0, canvas.height / size.height, 0, 0)

    this.scene = options.scene(size)
    this.system = new ParticleSystem(this.scene, {
      count: Math.max(0, Math.floor(resolve(options.particleCount ?? 2000, size))),
      colors: options.colors ?? ['#011C40', '#8AA6BF', '#DCE8F2', '#295773', '#A60D0D'],
      emissionRate: options.emissionRate ?? 1,
      integrator: options.integrator ?? 'euler',
      maxAge: options.maxAge ?? Infinity,
      random: options.random ?? Math.random,
    })
    this.fill(1)
    if (this.paused) this.drawStillFrame()
  }

  /** Computes many frames at once. Only the last ones are drawn, as the older ones have faded anyway. */
  private drawStillFrame(): void {
    const steps = Math.max(1, Math.round(resolve(this.options.stillFrameSteps ?? 300, this.size)))
    const drawn = Math.min(steps, Math.ceil(3 / Math.max(this.fade, 0.01)))
    for (let i = 0; i < steps; i++) {
      this.system?.step(1)
      if (i >= steps - drawn) this.draw(1)
    }
  }

  private get fade(): number {
    return Math.min(Math.max(this.options.fade ?? 0.1, 0), 1)
  }

  private fill(opacity: number): void {
    const { context, size } = this
    context.globalAlpha = opacity
    context.fillStyle = this.options.background ?? '#ffffff'
    context.fillRect(0, 0, size.width, size.height)
    context.globalAlpha = 1
  }

  private draw(dt: number): void {
    this.framesSinceFade += dt
    if (this.framesSinceFade >= SHORTEST_FADE) {
      this.fill(1 - (1 - this.fade) ** this.framesSinceFade)
      this.framesSinceFade = 0
    }
    const particles = this.system?.particles ?? []
    if (this.options.draw === 'trails') this.drawTrails(particles)
    else this.drawDots(particles)
    this.drawObstacles()
  }

  private drawDots(particles: readonly Particle[]): void {
    const { context, options } = this
    const { particleSize = 1, colorOf } = options
    for (const particle of particles) {
      context.fillStyle = colorOf ? colorOf(particle) : particle.color
      context.beginPath()
      context.arc(particle.x, particle.y, particleSize, 0, Math.PI * 2)
      context.fill()
    }
  }

  /**
   * Draws all trails of one colour in one go. Without a graphics card this gives more than twice the frames
   * of drawing them one by one. For dots it is slower, so they are drawn one by one.
   */
  private drawTrails(particles: readonly Particle[]): void {
    const { context, options } = this
    const paths = new Map<string, Path2D>()
    for (const particle of particles) {
      const color = options.colorOf ? options.colorOf(particle) : particle.color
      let path = paths.get(color)
      if (!path) paths.set(color, (path = new Path2D()))
      path.moveTo(particle.previousX, particle.previousY)
      path.lineTo(particle.x, particle.y)
    }
    context.lineWidth = options.particleSize ?? 1
    for (const [color, path] of paths) {
      context.strokeStyle = color
      context.stroke(path)
    }
  }

  private drawObstacles(): void {
    const { context, options, scene } = this
    if (options.obstacleColor === null) return
    context.fillStyle = options.obstacleColor ?? '#000000'
    for (const { x, y, radius } of scene?.obstacles ?? []) {
      context.beginPath()
      context.arc(x, y, radius, 0, Math.PI * 2)
      context.fill()
    }
  }
}

function resolve(value: number | ((size: Size) => number), size: Size): number {
  return typeof value === 'function' ? value(size) : value
}
