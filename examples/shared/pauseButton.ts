import type { FlowAnimation, FlowAnimationState } from '../../src/index.js'

/**
 * Starts an animation and lets a button pause and resume it. The button is disabled in the HTML, so that
 * nobody can press it before the animation is ready. Call it again to give the button to a new animation.
 * @param start - Creates the animation. It must pass the given callback on as `onStateChange`
 */
export function startWithPauseButton(
  button: HTMLButtonElement,
  start: (onStateChange: (state: FlowAnimationState) => void) => FlowAnimation,
): FlowAnimation {
  const animation = start(({ paused, running }) => {
    button.textContent = paused ? 'Play animation' : 'Pause animation'
    button.dataset.running = String(running)
  })
  button.onclick = () => animation.toggle()
  button.disabled = false
  return animation
}

/** Finds an element of the page, or stops with a clear message when the HTML and the script do not match. */
export function find<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector)
  if (!element) throw new Error(`The page has no element "${selector}".`)
  return element
}
