# Physics

What each flow is made of, and which parts are only there to look right.

| Flow | Data | Used in |
|---|---|---|
| Vortex street | Mock-up: formulas tuned by eye | `karman-streamlines`, `karman-trails` |
| Creeping flow | Simulation, solved with FEAScript | `creeping-flow-pillars` |

In every example the particles are tracers. They show the flow and do not change it.

Positions are in canvas pixels, with `y` pointing down. Speeds are in pixels per frame of 1/60 s.

## Vortex street (mock-up data)

The velocity is the sum of two parts. `CylinderFlow` gives the first and `VortexStreet` adds the second.

### 1. Flow around the cylinder

This is the textbook potential flow around a circle of radius $R$ in a stream of speed $U$, at distance $r$ and
angle $\theta$ from the centre:

$$
v_r = U\left(1 - \frac{R^2}{r^2}\right)\cos\theta, \qquad
v_\theta = -U\left(1 + \frac{R^2}{r^2}\right)\sin\theta
$$

It is an exact solution for a fluid without viscosity. It has no wake, so on its own it never makes vortices.

Inside the cylinder the formula has no physical meaning and grows without limit. Closer than $R/2$ to the centre it
is held constant, so that a particle that strays inside is not thrown off the canvas.

### 2. Vortices behind it

Vortices start at the top and bottom of the cylinder in turn, and turn in opposite ways. Each one moves to the right
at the stream speed $U$. At a distance $d$ from its centre it adds

$$
v_\theta = \frac{\Gamma}{d}, \qquad v_r = -0.01\,\frac{|\Gamma|}{d}
$$

Its strength depends on how far it has travelled, $s$, as a part of the canvas width:

$$
\Gamma = \pm\, k R\, \frac{s}{(s + 0.25)^2}
$$

It grows from zero, peaks at $kR$ when $s = 0.25$, and then fades slowly. The factor $k$ is the option
`circulationFactor`, 8 by default. A new vortex appears when the last one reaches $s = 0.2$.

### What is only for looks

- **The rhythm.** In a real wake it follows from the flow, with a Strouhal number near 0.2. Here it is a fixed part of
  the canvas width.
- **The growth and decay** of the vortices, and the slow pull towards their centres.
- **The speed** of the vortices. Real ones move somewhat slower than the stream.
- **The boundary.** The vortices add some flow through the cylinder surface, which a real solid does not allow.

So do not read forces, frequencies or speeds from this picture.

## Creeping flow (simulation)

When a fluid is very viscous, or the scale very small, inertia hardly matters. The flow then follows the Stokes
equations, for a velocity $\mathbf{u}$, a pressure $p$ and a viscosity $\mu$:

$$
-\mu \nabla^2 \mathbf{u} + \nabla p = 0, \qquad \nabla \cdot \mathbf{u} = 0
$$

The example solves them with [FEAScript](https://feascript.com/), using the finite element method. The setup is the one
of its [pillar array tutorial](https://feascript.com/tutorials/creeping-flow-2d-pillar-array.html):

- a channel 8 long and 2 high, with 8 pillars of radius 0.3;
- speed 1 at the inlet, no slip on walls and pillars, no stress at the outlet, and viscosity 1;
- 4,693 nodes and 2,214 triangles, with quadratic velocity and linear pressure.

The velocities come from solving these equations on a computer. They are not measured data.

### From the solution to the picture

1. The solver gives the velocity at the 4,693 nodes of the mesh. On the pillars it is zero.
2. Between the nodes it is interpolated linearly, in triangles. The solver uses quadratic curves there, so the picture
   differs from the solution by 0.25 % of the highest speed on average. The highest speed itself, 5.18 times the inlet
   speed, is kept.
3. Particles are moved with the midpoint method, which follows curved paths well.

A particle that has been followed for up to 900 frames is placed elsewhere. Otherwise particles would pile up next to
the pillars, where the fluid hardly moves.
