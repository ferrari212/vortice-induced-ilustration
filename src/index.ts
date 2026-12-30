/**
 * Animated particle flows on an HTML canvas.
 *
 * - {@link createVortexStreet} draws a vortex street behind a cylinder in one call.
 * - {@link createFlowAnimation} draws any flow that implements {@link VelocityField}.
 *
 * @packageDocumentation
 */
export { createVortexStreet, vortexStreetScene } from './vortexStreetAnimation.js'
export type { VortexStreetAnimationOptions, VortexStreetOptions } from './vortexStreetAnimation.js'
export { createFlowAnimation } from './flowAnimation.js'
export type { FlowAnimation, FlowAnimationOptions, FlowAnimationState } from './flowAnimation.js'
export { CylinderFlow } from './fields/cylinderFlow.js'
export { VortexStreet } from './fields/vortexStreet.js'
export type { Vortex, VortexStreetSettings } from './fields/vortexStreet.js'
export { ParticleSystem } from './particles.js'
export type { Integrator, Particle, ParticleSettings } from './particles.js'
export type { RandomSource } from './math.js'
export type { CircleObstacle, Scene, SceneFactory, Size, Vec2, VelocityField } from './velocityField.js'
