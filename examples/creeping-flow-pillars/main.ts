import { createFlowAnimation, type FlowAnimation, type SceneFactory } from '../../src/index.js'
import { find, startWithPauseButton } from '../shared/pauseButton.js'
import { FeascriptField, type SampledFlow } from './feascriptField.js'
import { CHANNEL, PILLAR_RADIUS, PILLARS } from './pillarArray.js'
import type { SolverMessage } from './solver.worker.js'
import type { SolverProgress } from './solvePillarArray.js'
import { SolverView } from './solverView.js'
import { COLOR_SCALES, speedColors, speedGradient, type ColorScale, type ColorScaleName } from './speedColors.js'

/** Solver time per frame. The inlet speed is 1, so the fluid needs 8 / 0.01 = 800 frames to cross the channel. */
const TIME_PER_FRAME = 0.01

const status = find<HTMLElement>('#status')
const pause = find<HTMLButtonElement>('#pause')
const runAgain = find<HTMLButtonElement>('#run-again')
const colors = find<HTMLSelectElement>('#colors')
for (const [name, { label }] of Object.entries(COLOR_SCALES)) colors.add(new Option(label, name))

const selectedScale = (): ColorScale => COLOR_SCALES[colors.value as ColorScaleName]
const solverView = new SolverView(find('#solver-view'), selectedScale())
let flow: SampledFlow | null = null
let animation: FlowAnimation | null = null

useSelectedScale()
colors.addEventListener('change', useSelectedScale)
runAgain.addEventListener('click', runSimulation)
runSimulation()

/** Solves the flow from the beginning, and then starts a new animation. */
function runSimulation(): void {
  animation?.destroy()
  animation = null
  flow = null
  pause.disabled = runAgain.disabled = true
  status.classList.remove('error')
  status.textContent = 'Step 1 of 3: loading the solver and the mesh.'
  solverView.start()

  const worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<SolverMessage>) => {
    if ('progress' in data) return showProgress(data.progress)
    worker.terminate()
    if ('error' in data) return showError(data.error)
    flow = data.flow
    status.textContent = `Solved in your browser in ${data.seconds.toFixed(1)} s.`
    find('#max-speed').textContent = `${flow.maxSpeed.toFixed(1)} × inlet speed`
    animate(flow)
    solverView.finish({ fade: true })
    runAgain.disabled = false
  }
  worker.onerror = (event) => {
    worker.terminate()
    showError(event.message || 'The solver could not start.')
  }
}

function showProgress(progress: SolverProgress): void {
  const text =
    progress.stage === 'solving'
      ? `Step 2 of 3: solving the flow on ${(progress.triangles.length / 6).toLocaleString('en')} triangles.`
      : 'Step 3 of 3: reading the speeds from the solution.'
  // Screen readers announce every change, so the text only changes with the stage
  if (status.textContent !== text) status.textContent = text
  solverView.show(progress)
}

function showError(reason: string): void {
  solverView.finish()
  status.classList.add('error')
  status.textContent = `The flow could not be computed. ${reason} Run the simulation again, or reload the page.`
  runAgain.disabled = false
}

function useSelectedScale(): void {
  const scale = selectedScale()
  find<HTMLElement>('.channel').style.setProperty('--background', scale.background)
  find<HTMLElement>('#gradient').style.background = speedGradient(scale)
  find('#color-hint').textContent = scale.hint
  solverView.setScale(scale)
  if (flow) animate(flow)
}

/** Starts the animation, or replaces it by one in the selected colours. A paused one stays paused. */
function animate(flow: SampledFlow): void {
  const scale = selectedScale()
  const colorOf = speedColors(scale)
  let pixelsPerFrame = 1

  const scene: SceneFactory = (size) => {
    const unit = size.width / CHANNEL.width
    const obstacles = PILLARS.map(({ x, y }) => ({
      x: x * unit,
      y: size.height - y * unit,
      radius: PILLAR_RADIUS * unit,
    }))
    const isSolid = (x: number, y: number) =>
      obstacles.some((pillar) => (x - pillar.x) ** 2 + (y - pillar.y) ** 2 < pillar.radius ** 2)
    const field = new FeascriptField(flow, size, TIME_PER_FRAME)
    pixelsPerFrame = field.pixelsPerFrame
    return {
      field,
      obstacles,
      inlet: (random) => ({ x: 0, y: random() * size.height }),
      seed: (random) => {
        let point
        do point = { x: random() * size.width, y: random() * size.height }
        while (isSolid(point.x, point.y))
        return point
      },
      isOutside: (x) => x >= size.width,
    }
  }

  const wasPaused = animation?.paused
  animation?.destroy()
  animation = startWithPauseButton(pause, (onStateChange) =>
    createFlowAnimation(find('#flow'), {
      scene,
      particleCount: ({ width, height }) => Math.min(3000, (width * height) / 90),
      draw: 'trails',
      particleSize: 1.5,
      fade: 0.06,
      colorOf: ({ speed }) => colorOf(speed / pixelsPerFrame / flow.maxSpeed),
      background: scale.background,
      obstacleColor: scale.pillars,
      integrator: 'midpoint',
      maxAge: 900,
      autoplay: !wasPaused,
      onStateChange,
    }),
  )
  // Visitors who asked for less motion, but pressed play, keep a moving picture
  if (wasPaused === false) animation.play()
}
