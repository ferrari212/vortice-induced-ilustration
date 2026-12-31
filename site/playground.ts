import { find } from '../examples/shared/pauseButton.js'
import {
  createFlowAnimation,
  createVortexStreet,
  type FlowAnimation,
  type FlowAnimationOptions,
  type Scene,
  type VortexStreetAnimationOptions,
} from '../src/index.js'
import { presets } from './presets.js'

/** The code runs once the visitor has not typed for this long, in milliseconds. */
const TYPING_PAUSE = 400

/**
 * Starts the live editor: a text field with code, and the animation that this code draws.
 *
 * The code runs in the visitor's own page and is never taken from the address, so nobody can send a link that
 * runs their code on someone else's computer. The address can only choose one of the presets.
 */
export function startPlayground(): void {
  const editor = find<HTMLTextAreaElement>('#try-code')
  const stage = find<HTMLElement>('#try-stage')
  const status = find<HTMLElement>('#try-status')
  const select = find<HTMLSelectElement>('#try-preset')
  const pauseButton = find<HTMLButtonElement>('#try-pause')
  let current: { canvas: HTMLCanvasElement; animations: FlowAnimation[] } | null = null
  let typingTimer = 0

  const showState = () => {
    const paused = current?.animations.every((animation) => animation.paused) ?? true
    pauseButton.textContent = paused ? 'Play animation' : 'Pause animation'
  }

  const showProblem = (problem: unknown) => {
    const reason = problem instanceof Error ? problem.message : String(problem)
    status.textContent = `This code does not work yet: ${reason}`
  }

  /** Runs the code on a canvas of its own. The old picture stays when the code does not work. */
  const run = () => {
    clearTimeout(typingTimer)
    const canvas = document.createElement('canvas')
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', 'The animation drawn by the code')
    stage.append(canvas)

    const animations: FlowAnimation[] = []
    let problem: unknown = null
    const onProblem = (error: unknown) => {
      if (problem !== null) return
      problem = error
      showProblem(error)
    }
    const flow = (target: HTMLCanvasElement, options: FlowAnimationOptions) => {
      const scene: FlowAnimationOptions['scene'] = (size) => watch(options.scene(size), onProblem)
      animations.push(createFlowAnimation(target, { ...options, scene, onStateChange: showState }))
      return animations[animations.length - 1]
    }
    const street = (target: HTMLCanvasElement, options?: VortexStreetAnimationOptions) => {
      animations.push(createVortexStreet(target, { ...options, onStateChange: showState }))
      return animations[animations.length - 1]
    }

    try {
      new Function('canvas', 'createFlowAnimation', 'createVortexStreet', `'use strict';\n${editor.value}`)(
        canvas,
        flow,
        street,
      )
      if (animations.length === 0) throw new Error('it must call createFlowAnimation or createVortexStreet.')
    } catch (error) {
      for (const animation of animations) animation.destroy()
      canvas.remove()
      showProblem(error)
      return
    }

    for (const animation of current?.animations ?? []) animation.destroy()
    current?.canvas.remove()
    current = { canvas, animations }
    if (problem === null) status.textContent = ''
    showState()
  }

  const load = () => {
    editor.value = presets[select.selectedIndex].code
    run()
  }

  select.replaceChildren(...presets.map(({ id, name }) => new Option(name, id)))
  const wanted = new URLSearchParams(location.search).get('flow')
  select.selectedIndex = Math.max(
    0,
    presets.findIndex(({ id }) => id === wanted),
  )
  select.addEventListener('change', load)
  find('#try-reset').addEventListener('click', load)
  editor.addEventListener('input', () => {
    clearTimeout(typingTimer)
    typingTimer = window.setTimeout(run, TYPING_PAUSE)
  })
  pauseButton.addEventListener('click', () => {
    for (const animation of current?.animations ?? []) animation.toggle()
  })
  load()
}

/** Checks a scene at once, so that mistakes give a message, and keeps checking its velocities. */
function watch(scene: Scene, onProblem: (error: unknown) => void): Scene {
  const { field } = scene
  const velocityAt = (x: number, y: number) => {
    const velocity = field.velocityAt(x, y)
    if (Number.isFinite(velocity?.x) && Number.isFinite(velocity?.y)) return velocity
    throw new Error('velocityAt must return two numbers, such as { x: 2, y: 0 }.')
  }
  const start = scene.inlet(Math.random)
  velocityAt(start.x, start.y)
  scene.isOutside(start.x, start.y)
  return {
    ...scene,
    field: {
      advance: field.advance?.bind(field),
      velocityAt: (x, y) => {
        try {
          return velocityAt(x, y)
        } catch (error) {
          onProblem(error)
          return { x: 0, y: 0 }
        }
      },
    },
  }
}
