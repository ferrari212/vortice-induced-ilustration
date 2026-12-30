import { CHANNEL, PILLAR_RADIUS, PILLARS } from './pillarArray.js'
import type { SolverProgress } from './solvePillarArray.js'
import { speedColors, type ColorScale } from './speedColors.js'

const FADE_OUT_DURATION = 400

/**
 * Shows the solver at work, over the channel:
 * - while the equations are solved, a highlight sweeps over the mesh they are solved on. It shows that the
 *   solver is busy, not how far it is;
 * - while the solution is sampled, the triangles that are done get the colour of their speed.
 *
 * The sweep is a CSS animation (see style.css), which visitors who ask for less motion do not get.
 */
export class SolverView {
  private progress: SolverProgress | null = null
  /** The corner positions of the triangles: x1, y1, x2, y2, x3, y3 for each. */
  private triangles: Float32Array = new Float32Array()
  private readonly canvas: HTMLCanvasElement
  private readonly context: CanvasRenderingContext2D
  private fadeOut: Animation | null = null

  /** @param container - An element with a canvas in it */
  constructor(
    private readonly container: HTMLElement,
    private scale: ColorScale,
  ) {
    this.canvas = container.querySelector('canvas')!
    this.context = this.canvas.getContext('2d')!
    new ResizeObserver(() => this.draw()).observe(this.canvas)
  }

  /** Covers the channel, for a new run of the solver. */
  start(): void {
    this.fadeOut?.cancel()
    this.progress = null
    this.triangles = new Float32Array()
    this.container.dataset.stage = 'loading'
    this.container.hidden = false
    this.draw()
  }

  show(progress: SolverProgress): void {
    this.progress = progress
    this.container.dataset.stage = progress.stage
    if (progress.stage === 'solving') this.triangles = progress.triangles
    this.draw()
  }

  setScale(scale: ColorScale): void {
    this.scale = scale
    this.draw()
  }

  /** Uncovers the channel, at once or by fading out over what is behind. */
  finish({ fade = false } = {}): void {
    const { container } = this
    if (!fade || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      container.hidden = true
      return
    }
    const fadeOut = container.animate({ opacity: [1, 0] }, { duration: FADE_OUT_DURATION, fill: 'forwards' })
    fadeOut.onfinish = () => {
      container.hidden = true
      fadeOut.cancel() // Gives the opacity back, for the next run
    }
    this.fadeOut = fadeOut
  }

  private draw(): void {
    const { canvas, context, scale, progress } = this
    if (this.container.hidden) return
    const pixelRatio = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(canvas.clientWidth * pixelRatio)
    canvas.height = Math.round(canvas.clientHeight * pixelRatio)

    // From here on in the units of the solver, with the vertical axis pointing up
    const unit = canvas.width / CHANNEL.width
    context.setTransform(unit, 0, 0, -canvas.height / CHANNEL.height, 0, canvas.height)
    context.fillStyle = scale.background
    context.fillRect(0, 0, CHANNEL.width, CHANNEL.height)
    context.lineWidth = (0.75 * pixelRatio) / unit
    this.drawMesh()
    if (progress?.stage === 'sampling') this.drawSpeeds(progress.done, progress.speeds)
    this.drawPillars()
  }

  private drawMesh(): void {
    const { context, triangles } = this
    context.beginPath()
    for (let i = 0; i < triangles.length; i += 6) this.addTriangle(i)
    context.strokeStyle = this.scale.mesh
    context.stroke()
  }

  private drawSpeeds(done: number, speeds: Float32Array): void {
    const { context, triangles } = this
    const colorOf = speedColors(this.scale)
    speeds.forEach((speed, triangle) => {
      const i = 6 * triangle
      const center = (triangles[i] + triangles[i + 2] + triangles[i + 4]) / 3
      if (center > done * CHANNEL.width) return
      context.beginPath()
      this.addTriangle(i)
      context.fillStyle = context.strokeStyle = colorOf(speed)
      context.fill()
      context.stroke() // Closes the hairline gaps between neighbours
    })
  }

  private addTriangle(i: number): void {
    const { context, triangles } = this
    context.moveTo(triangles[i], triangles[i + 1])
    context.lineTo(triangles[i + 2], triangles[i + 3])
    context.lineTo(triangles[i + 4], triangles[i + 5])
    context.closePath()
  }

  private drawPillars(): void {
    const { context } = this
    context.fillStyle = this.scale.pillars
    for (const { x, y } of PILLARS) {
      context.beginPath()
      context.arc(x, y, PILLAR_RADIUS, 0, 2 * Math.PI)
      context.fill()
    }
  }
}
