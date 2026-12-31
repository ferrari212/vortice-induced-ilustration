/**
 * The channel with pillars of the FEAScript tutorial, in its own units: lengths relative to half the
 * channel height, speeds relative to the inlet speed.
 * https://feascript.com/tutorials/creeping-flow-2d-pillar-array.html
 *
 * The mesh file holds this same geometry. It is repeated here to draw the pillars.
 */
export const CHANNEL = { width: 8, height: 2 }

export const PILLAR_RADIUS = 0.3

/** The pillar centres. Columns of two and one take turns. */
export const PILLARS: readonly { x: number; y: number }[] = [
  { x: 2, y: 0.5 },
  { x: 2, y: 1.5 },
  { x: 3, y: 1 },
  { x: 4, y: 0.5 },
  { x: 4, y: 1.5 },
  { x: 5, y: 1 },
  { x: 6, y: 0.5 },
  { x: 6, y: 1.5 },
]
