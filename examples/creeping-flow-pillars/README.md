# Creeping flow through pillars

**Simulation.** The flow is a simulation: the Stokes equations solved with
[FEAScript](https://feascript.com/) using the finite element method. It is not measured data.

The setup follows the FEAScript tutorial
[Creeping flow through a 2D pillar array](https://feascript.com/tutorials/creeping-flow-2d-pillar-array.html).

While the solver works, the page shows the mesh it works on, with a highlight that sweeps over it. It says that the
solver is busy, not how far it is. **Run simulation again** solves the flow once more, from the beginning.

| File | What it does |
|---|---|
| `solvePillarArray.ts` | Solves the flow with FEAScript and gives the velocity at each node of the mesh, as `[x, y, u, v]` |
| `solver.worker.ts` | Runs the solver in a web worker, so that the page stays responsive |
| `pillarArray.ts` | The size of the channel and the positions of the pillars |
| `solverView.ts` | Shows the solver at work |
| `speedColors.ts` | The colour scales |
| `main.ts` | Passes the points to the `PointField` of the library, and connects everything to the page |

All code that knows about FEAScript is in this folder. The library in `src/` does not depend on it.

## Colour scales

The list under the animation sets the colours of the speeds. The legend always shows the scale in use.

| Scale | Good for | Keep in mind |
|---|---|---|
| Blue | Most uses, also for colour-blind people | |
| Green to red | Showing at a glance where the flow is fast | Hard to read with red-green colour blindness |
| Rainbow (Turbo) | The classic look of flow simulations | Its bands can look like sudden changes that are not in the flow |
| Viridis | Scientific papers, also for colour-blind people | |
| Heat (Inferno) | Strong contrast on screens and slides | It looks like a thermal image, but it shows speed |
| Grey | Reports printed in black and white | |

To add a scale, add an entry to `COLOR_SCALES` in `speedColors.ts`. The list and the legend follow.

## Credits

Example and simulation by [Felipe Ferrari](https://shiptodata.com/).

`pillar_triang_quadratic.msh` is an unchanged copy of the mesh in
[FEAScript-core](https://github.com/FEAScript/FEAScript-core/tree/main/examples/creepingFlow/pillarArray2DCreepingFlow),
MIT License, © 2023-2026 FEAScript.

The colours of Turbo are by Google (Apache License 2.0). Those of Viridis and Inferno are by Nathaniel Smith and
Stéfan van der Walt (CC0). The darkest part of each is left out, because it would not show on the dark background.
