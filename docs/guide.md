# Guide

How the library works, and how to draw your own flow with it.

## The idea

The library does one thing: it moves particles through a flow and draws them. It does not compute flows, and it does
not know where a flow comes from. It asks one question, over and over: *what is the velocity at this point?*

```ts
interface VelocityField {
  velocityAt(x: number, y: number): { x: number; y: number }
  advance?(dt: number): void
}
```

- Positions are in canvas pixels. `x` grows to the right and `y` grows **down**.
- Velocities are in pixels per frame. A frame is 1/60 s on every display, also on faster ones.
- `advance` is for flows that change in time. Leave it out for a steady flow.

Everything that can answer this question can be drawn: a formula, a file, a solver or measurements.

To get a feeling for it, change the code in the
[live editor](https://ferrari212.github.io/vortice-induced-ilustration/#try) and watch the picture follow.

## A flow from a formula

A scene is a field plus the rules for where particles enter and leave. It is built from the canvas size, and built
again when the size changes.

```ts
import { createFlowAnimation } from 'https://ferrari212.github.io/vortice-induced-ilustration/lib/v1/vortex-flow.js'

createFlowAnimation(document.querySelector('canvas'), {
  scene: ({ width, height }) => ({
    // A river that is fastest in the middle and winds a little
    field: {
      velocityAt: (x, y) => ({
        x: 4 * (y / height) * (1 - y / height) * 3,
        y: 0.5 * Math.sin((2 * Math.PI * x) / width),
      }),
    },
    // New particles enter at the left edge
    inlet: (random) => ({ x: 0, y: random() * height }),
    // At the start, particles are everywhere
    seed: (random) => ({ x: random() * width, y: random() * height }),
    // Particles beyond the right edge enter again
    isOutside: (x) => x > width,
  }),
  // Slow particles at the banks are moved elsewhere after 10 seconds
  maxAge: 600,
})
```

| Part of the scene | Needed | What it is for |
|---|---|---|
| `field` | Yes | The velocity at any point |
| `inlet` | Yes | Where a particle enters, at first and after it left |
| `isOutside` | Yes | Whether a particle has left |
| `seed` | No | Where particles start. Without it the canvas starts empty and particles enter one by one |
| `obstacles` | No | Circles to draw on top. The field itself must keep the flow out of them |

## A flow from a solver or a file

A solver, a file or an experiment usually gives the velocity at a number of points. `PointField` turns such a list
into a field:

```ts
import { fitToCanvas, PointField } from 'https://ferrari212.github.io/vortice-induced-ilustration/lib/v1/vortex-flow.js'

const field = new PointField([
  [0.2, 1.1, 0.9, 0.1], // x, y, u, v: the position, and the velocity there
  [1.7, 0.4, 1.3, -0.2],
  // ...
])
```

- **The points can lie anywhere**, in any order. A grid works too, and so do points given twice.
- **Between the points** the velocity changes linearly. `PointField` joins the points into triangles, each point with
  its neighbours, so put more points where the velocity changes fast.
- **Beyond the outer points** it uses the closest velocity on their outline.
- **Holes are filled in** from the points around them. To keep the flow out of a solid, give points with zero velocity
  on its surface.

The field keeps the units of your data. `fitToCanvas` turns them into canvas pixels, and flips `y`, which points up in
most data. Create the `PointField` once and fit it inside the scene, which runs again when the canvas is resized:

```ts
scene: (size) => ({
  field: fitToCanvas(field, { domain: { x: 0, y: 0, width: 8, height: 2 }, size, timePerFrame: 0.01 }),
  // ...
})
```

`domain` is the part of the data that fills the canvas. `timePerFrame` is how much time of the data passes in each
frame: higher values play faster. `fitToCanvas` works with every field, also with your own `velocityAt`.

The [creeping-flow example](../examples/creeping-flow-pillars/) does this for the finite element solver FEAScript:

1. **Get the points** ([solvePillarArray.ts](../examples/creeping-flow-pillars/solvePillarArray.ts)). It solves the flow
   and returns the velocity at each node of the mesh. The nodes are closer together near the pillars. **Keep code that
   knows about your source in your project, not in the library**, so that the library works with every source.
2. **Draw them** ([main.ts](../examples/creeping-flow-pillars/main.ts)). It passes the points to `PointField` and fits
   them to the canvas.

Things to watch for:

- **Leave out points without a value.** Some solvers give `NaN` inside solids. `PointField` stops with a message that
  names the point.
- **Return finite numbers everywhere** if you write your own `velocityAt`, also inside solids and beyond the edges.
  Beyond an outlet, use the velocity at the edge, or particles stop just before they leave.
- **Set `maxAge`** when the fluid sticks to walls, or particles pile up there.
- **Set `integrator: 'midpoint'`** when paths curve strongly or gaps are narrow.
- **Solve in a web worker** when it takes more than a moment, so that the page stays responsive.
- **Say where the data comes from.** A moving picture looks convincing, whether it is a simulation or a formula.

## Pausing, resizing and removing

The animation follows the canvas size and stops by itself while it is off screen or in a hidden tab. For visitors who
ask their system for less motion, it starts paused with a still picture. Always give people a way to pause:

```ts
const animation = createVortexStreet(canvas, {
  onStateChange: ({ paused }) => {
    button.textContent = paused ? 'Play animation' : 'Pause animation'
  },
})
button.addEventListener('click', () => animation.toggle())

// When the canvas is removed from the page
animation.destroy()
```

`onStateChange` is also called once during creation, before `animation` has a value. Use its argument, as above.

`paused` is what the visitor chose. `running` is whether frames are being drawn now, so it is also false off screen.
