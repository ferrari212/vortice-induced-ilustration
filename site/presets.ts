/** A piece of code that the live editor starts from. */
export interface Preset {
  /** Selects it in the address of the page, as in `?flow=waves`. */
  id: string
  name: string
  code: string
}

export const presets: readonly Preset[] = [
  {
    id: 'waves',
    name: 'Waves, from a formula',
    // The README shows this same code. A test compares them
    code: `createFlowAnimation(canvas, {
  scene: ({ width, height }) => ({
    field: {
      // Velocity at the point (x, y), in pixels per frame.
      // Try 4 instead of 2, or 100 instead of 40
      velocityAt: (x, y) => ({ x: 2, y: Math.sin(x / 40) }),
    },
    // Particles enter anywhere on the left edge...
    inlet: (random) => ({ x: 0, y: random() * height }),
    // ...and enter again once they are beyond the right edge
    isOutside: (x, y) => x > width,
  }),
})`,
  },
  {
    id: 'streamlines',
    name: 'Vortex street, streamlines',
    code: `createVortexStreet(canvas, {
  // Size of the cylinder, in pixels
  radius: 22,
  // Speed of the stream, in pixels per frame
  freeStream: 1.5,
  // Strength of the vortices. Try 0: they disappear
  circulationFactor: 8,
  // Particles that enter per frame
  emissionRate: 2,
  colors: ['#011C40', '#295773', '#A60D0D'],
})`,
  },
  {
    id: 'trails',
    name: 'Vortex street, trails',
    code: `createVortexStreet(canvas, {
  // Particles are everywhere from the start. Try 'inlet'
  seeding: 'domain',
  particleCount: 1200,
  // Lines instead of dots. Try 'dots'
  draw: 'trails',
  // How fast the lines disappear, from 0 to 1
  fade: 0.03,
  radius: 22,
  obstacleColor: '#011C40',
})`,
  },
]
