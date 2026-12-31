# Vortex Flow

A small TypeScript library that animates particles in a flow on an HTML canvas. It comes with a vortex street behind a
cylinder, and it can draw any other flow you give it.

**[See the examples](https://ferrari212.github.io/vortice-induced-ilustration/)** ·
[Guide](docs/guide.md) · [Physics](docs/physics.md) ·
[API reference](https://ferrari212.github.io/vortice-induced-ilustration/api/)

![Coloured trails showing the vortices behind a cylinder](public/previews/karman-trails.jpg)

- One file of 17 kB (6 kB compressed), with no dependencies.
- Follows the canvas size, and stops while it is off screen or in a hidden tab.
- Starts paused for visitors who ask their system for less motion.
- Runs at the same speed on every display.

The library **draws** flows. It does not compute them: see [Examples](#examples) for where each flow comes from.

## Quick start

There is nothing to install. Give the canvas a size, then import the library from its public address:

```html
<canvas id="flow" style="width: 100%; height: 320px"></canvas>

<script type="module">
  import { createVortexStreet } from 'https://ferrari212.github.io/vortice-induced-ilustration/lib/v1/vortex-flow.js'

  const animation = createVortexStreet(document.querySelector('#flow'), {
    colors: ['#A60D0D'],
    background: '#DCE8F2',
  })
  // animation.pause(), animation.play(), animation.toggle(), animation.destroy()
</script>
```

## Draw your own flow

Tell the library how fast the flow moves at any point, and it draws the streamlines. This is all it takes for a wave:

```js
createFlowAnimation(canvas, {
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
})
```

- `velocityAt` gives the velocity at a point. Here everything moves 2 pixels to the right per frame, and up and down in
  a wave.
- `inlet` says where a particle enters.
- `isOutside` says when it has left, so that it can enter again.

**[Change this code and watch the result](https://ferrari212.github.io/vortice-induced-ilustration/#try)** in the live
editor. The [guide](docs/guide.md) goes further, up to connecting a solver.

## Draw points with a known velocity

Measurements and solvers often give the velocity at a list of points. Pass them on as `[x, y, u, v]`: the position,
and the velocity there. The points can lie anywhere, in any order. They need no grid and no equal spacing.

```js
import { createFlowAnimation, fitToCanvas, PointField } from
  'https://ferrari212.github.io/vortice-induced-ilustration/lib/v1/vortex-flow.js'

const field = new PointField([
  [0, 0, 1, 0],
  [0, 2, 1, 0],
  [3.1, 0.7, 2.4, 0.3],
  [4.6, 1.5, 1.8, -0.5],
  [8, 0, 1, 0],
  [8, 2, 1, 0],
])

createFlowAnimation(canvas, {
  scene: (size) => ({
    // Shows 8 by 2 units of the data. In each frame, 0.02 units of its time pass
    field: fitToCanvas(field, { domain: { width: 8, height: 2 }, size, timePerFrame: 0.02 }),
    inlet: (random) => ({ x: 0, y: random() * size.height }),
    isOutside: (x) => x >= size.width,
  }),
})
```

- `PointField` joins the points into triangles and interpolates between them.
- `fitToCanvas` turns the units of your data into canvas pixels, with `y` pointing up in the data.

The creeping flow example draws the 4,693 points of a solver this way. The
[guide](docs/guide.md#a-flow-from-a-solver-or-a-file) says what to watch for.

## Examples

| Example | Data | Where the flow comes from |
|---|---|---|
| [Vortex street, streamlines](examples/karman-streamlines/) | **Mock-up data** | Simple formulas tuned to look like a vortex street. It is not a simulation result. |
| [Vortex street, trails](examples/karman-trails/) | **Mock-up data** | The same formulas, with 5,000 particles and long traces. It is not a simulation result. |
| [Creeping flow through pillars](examples/creeping-flow-pillars/) | **Simulation** | The Stokes equations, solved in the browser with [FEAScript](https://feascript.com/) using the finite element method. It is not measured data. |

The library does not know where a flow comes from. All code for FEAScript is in the folder of its example, which also
shows how to connect another solver.

## Options

Options of `createVortexStreet`:

| Option | Default | What it does |
|---|---|---|
| `radius` | 1/32 of the width | Cylinder radius, in pixels |
| `freeStream` | 1/1000 of the width, at least 1 | Speed of the stream, in pixels per frame of 1/60 s |
| `circulationFactor` | `8` | Strength of the vortices |
| `seeding` | `'inlet'` | `'inlet'`: particles enter in front of the cylinder. `'domain'`: they fill the canvas from the start |

Options of both `createVortexStreet` and `createFlowAnimation`:

| Option | Default | What it does |
|---|---|---|
| `particleCount` | `2000` | Largest number of particles |
| `emissionRate` | `1` | Particles entering per frame, when they do not fill the canvas from the start |
| `draw` | `'dots'` | `'dots'` or `'trails'` |
| `particleSize` | `1` | Radius of a dot or width of a trail, in pixels |
| `colors` | Blues and a red | Colours to pick from |
| `colorOf` | | Function that gives the colour of a particle, for example from its speed. Replaces `colors` |
| `background` | `'#ffffff'` | Background colour. It must be opaque |
| `fade` | `0.1` | How fast traces disappear, from 0 to 1 |
| `obstacleColor` | `'#000000'` | Colour of the cylinder or other solids, or `null` to leave them out |
| `integrator` | `'euler'` | `'midpoint'` is more accurate on curved paths, and takes twice the work |
| `maxAge` | No limit | Frames after which a particle is placed elsewhere |
| `autoplay` | `true` | Whether to start by itself |
| `respectReducedMotion` | `true` | Whether to start paused for visitors who ask for less motion |
| `stillFrameSteps` | `300`, or one crossing of the canvas for the vortex street | Frames computed for the still picture that is shown when paused from the start |
| `pixelRatio` | That of the display, up to 2 | Canvas pixels per CSS pixel |
| `onStateChange` | | Called with `{ paused, running }` at the start and at every change |

`radius`, `freeStream`, `particleCount` and `stillFrameSteps` also take a function of the canvas size, such as
`({ width }) => width / 10`.

## Development

You need Node.js 22.12, 24 or 26, or later. The automatic checks use version 26.

```sh
npm install
npm run dev        # the examples, at http://localhost:5173
npm test           # unit tests
npm run typecheck
npm run build      # the website, the library file and the API reference, in dist/
npm run test:e2e   # browser tests of the built site, in Microsoft Edge
```

Use `npm run dev` to see the pages while you work. A plain file server in this folder, such as
`python -m http.server`, does not work, because browsers cannot run TypeScript. It does work for the built site: run
`npm run build`, then `python -m http.server 8080 --directory dist`.

To run the browser tests in Chrome, set `PLAYWRIGHT_CHANNEL=chrome`.

| Folder | Contents |
|---|---|
| `src/` | The library |
| `examples/` | One folder per example, plus `shared/` for the page styles and the pause button |
| `index.html`, `site/`, `public/` | The landing page |
| `docs/` | Guide, physics, and [instructions for updating shiptodata.com](docs/website-integration-prompt.md) |
| `tests/` | Unit tests, browser tests, and the original scripts of 2019 to compare with |

### Publishing

Every push to `master` runs all checks and then publishes to GitHub Pages. This needs **Settings > Pages > Source** set
to **GitHub Actions**.

Other websites load `lib/v1/vortex-flow.js` directly, so:

- **Keep that file compatible.** Publish a breaking change as `lib/v2/`, and keep `v1` next to it.
- **Do not rename this repository.** GitHub Pages does not redirect old addresses.

A new version reaches those websites within about 10 minutes, the time browsers keep the file.

## Credits and license

The examples and simulations are by [Felipe Ferrari](https://shiptodata.com/).

[MIT License](LICENSE), © 2019 ferrari212.

The creeping-flow example uses [FEAScript](https://github.com/FEAScript/FEAScript-core) and its pillar array mesh, both
under the MIT License, © 2023-2026 FEAScript.
