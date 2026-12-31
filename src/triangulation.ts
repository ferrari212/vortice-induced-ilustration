/** The corners of an outer triangle that holds all points lie this many times the size of the data away. */
const FAR = 1e4
/**
 * Points are moved at random by this part of the size of the data. Points on one line or circle, as in every
 * regular grid, have no single best set of triangles, and rounding errors would then decide. This is far
 * above those errors and far below anything visible.
 */
const NUDGE = 1e-9

/** A position between three points: a weighted average of them. The weights add up to 1. */
export interface Blend {
  points: readonly [number, number, number]
  weights: readonly [number, number, number]
}

/**
 * Joins points into triangles, so that values known at the points can be interpolated between them. The points
 * can lie anywhere, in any order.
 *
 * It is a Delaunay triangulation, which avoids long and thin triangles. Each point is added in the triangle that
 * holds it, and sides are then swapped where that gives better triangles (Lawson's algorithm).
 */
export class Triangulation {
  private readonly count: number
  /** The points, scaled to a size of 1 around the origin, and then the three corners of the outer triangle. */
  private readonly xs: Float64Array
  private readonly ys: Float64Array
  /**
   * Triangle `t` has the sides `3t`, `3t + 1` and `3t + 2`, counter-clockwise. For each side: the point it
   * starts from, and the same side in the triangle next to it, or -1.
   */
  private readonly starts: Int32Array
  private readonly twins: Int32Array
  private triangleCount = 1
  /** The sides around all points, as pairs of points. */
  private readonly outline: [number, number][] = []
  /** A grid of cells over the data, with a triangle near each. It makes searches short. */
  private readonly cellsPerSide: number
  private readonly cells: Int32Array
  private readonly toUnit: { x: number; y: number; scale: number; width: number; height: number }

  /** The coordinates must be finite numbers, for at least one point. */
  constructor(xs: ArrayLike<number>, ys: ArrayLike<number>) {
    const count = (this.count = xs.length)
    const [left, right] = range(xs)
    const [bottom, top] = range(ys)
    const scale = 1 / (Math.max(right - left, top - bottom) || 1)
    this.toUnit = {
      ...{ x: (left + right) / 2, y: (bottom + top) / 2, scale },
      ...{ width: (right - left) * scale, height: (top - bottom) * scale },
    }

    this.xs = new Float64Array(count + 3)
    this.ys = new Float64Array(count + 3)
    let random = 1
    const nudge = () => ((random = (random * 48271) % 2147483647) / 2147483647 - 0.5) * NUDGE
    for (let i = 0; i < count; i++) {
      this.xs[i] = (xs[i] - this.toUnit.x) * scale + nudge()
      this.ys[i] = (ys[i] - this.toUnit.y) * scale + nudge()
    }
    this.xs.set([-FAR, FAR, 0], count)
    this.ys.set([-FAR, -FAR, FAR], count)

    this.starts = new Int32Array(3 * (2 * count + 1))
    this.twins = new Int32Array(this.starts.length).fill(-1)
    this.starts.set([count, count + 1, count + 2])
    this.cellsPerSide = Math.ceil(Math.sqrt(4 * count))
    this.addAll()
    this.cells = this.findCells()
    this.findOutline()
  }

  /** The points around a position. Beyond the points, it is the closest position on the outline that counts. */
  at(x: number, y: number): Blend {
    const { count, starts, xs, ys, toUnit } = this
    const px = (x - toUnit.x) * toUnit.scale
    const py = (y - toUnit.y) * toUnit.scale
    const first = 3 * this.find(px, py, this.cells[this.cellOf(px, py)])
    const a = starts[first]
    const b = starts[first + 1]
    const c = starts[first + 2]
    if (a >= count || b >= count || c >= count) return this.closestOnOutline(px, py)
    // All relative to c. The weight of a corner is the area of the triangle opposite to it
    const ax = xs[a] - xs[c]
    const ay = ys[a] - ys[c]
    const bx = xs[b] - xs[c]
    const by = ys[b] - ys[c]
    const dx = px - xs[c]
    const dy = py - ys[c]
    const area = ax * by - ay * bx
    const weightA = (dx * by - dy * bx) / area
    const weightB = (ax * dy - ay * dx) / area
    return { points: [a, b, c], weights: [weightA, weightB, 1 - weightA - weightB] }
  }

  private closestOnOutline(px: number, py: number): Blend {
    const { xs, ys } = this
    let best: Blend = { points: [0, 0, 0], weights: [1, 0, 0] }
    let shortest = Infinity
    for (const [a, b] of this.outline) {
      const [sideX, sideY] = [xs[b] - xs[a], ys[b] - ys[a]]
      const along = ((px - xs[a]) * sideX + (py - ys[a]) * sideY) / (sideX * sideX + sideY * sideY)
      const part = Math.min(Math.max(along, 0), 1)
      const distance = (xs[a] + part * sideX - px) ** 2 + (ys[a] + part * sideY - py) ** 2
      if (distance >= shortest) continue
      shortest = distance
      best = { points: [a, b, b], weights: [1 - part, part, 0] }
    }
    return best
  }

  /** Walks from one triangle to the next, towards a position. */
  private find(px: number, py: number, triangle: number): number {
    for (let step = 0; step < this.triangleCount; step++) {
      let side = 3 * triangle
      const end = side + 3
      while (side < end && !this.isBeyond(side, px, py)) side++
      if (side === end || this.twins[side] === -1) break
      triangle = Math.floor(this.twins[side] / 3)
    }
    return triangle
  }

  /** Whether a position is on the other side of a side. Exactly one of a side and its twin can say so. */
  private isBeyond(side: number, px: number, py: number): boolean {
    const { xs, ys, starts } = this
    const from = starts[side]
    const to = starts[next(side)]
    const a = Math.min(from, to)
    const b = Math.max(from, to)
    const turn = (xs[b] - xs[a]) * (py - ys[a]) - (ys[b] - ys[a]) * (px - xs[a])
    return from < to ? turn < 0 : turn > 0
  }

  private addAll(): void {
    const { count, cellsPerSide, xs, ys } = this
    // Row by row, to and fro, so that each point is close to the one before
    const order = Array.from({ length: count }, (_, point) => {
      const cell = this.cellOf(xs[point], ys[point])
      const [row, column] = [Math.floor(cell / cellsPerSide), cell % cellsPerSide]
      return { point, key: row * cellsPerSide + (row % 2 === 0 ? column : cellsPerSide - 1 - column) }
    }).sort((a, b) => a.key - b.key)
    for (const { point } of order) this.add(point)
  }

  private add(point: number): void {
    const { starts, twins } = this
    // Splits the triangle a-b-c around the point into a-b-point, b-c-point and c-a-point
    const first = 3 * this.find(this.xs[point], this.ys[point], this.triangleCount - 1)
    const second = 3 * this.triangleCount++
    const third = 3 * this.triangleCount++
    const [a, b, c] = [starts[first], starts[first + 1], starts[first + 2]]
    const [besideB, besideC] = [twins[first + 1], twins[first + 2]]
    starts.set([a, b, point], first)
    starts.set([b, c, point], second)
    starts.set([c, a, point], third)
    this.join(second, besideB)
    this.join(third, besideC)
    this.join(first + 1, second + 2)
    this.join(second + 1, third + 2)
    this.join(third + 1, first + 2)

    const toCheck = [first, second, third]
    while (toCheck.length > 0) {
      const side = toCheck.pop()!
      const twin = twins[side]
      if (twin === -1 || !this.isInCircle(side, starts[previous(twin)])) continue
      // Swaps the side for the one between the two points opposite to it
      const [afterPoint, afterOpposite] = [previous(side), previous(twin)]
      starts[side] = starts[afterOpposite]
      starts[twin] = starts[afterPoint]
      this.join(side, twins[afterOpposite])
      this.join(twin, twins[afterPoint])
      this.join(afterPoint, afterOpposite)
      toCheck.push(side, next(twin))
    }
  }

  private join(side: number, other: number): void {
    this.twins[side] = other
    if (other !== -1) this.twins[other] = side
  }

  /**
   * Whether a point lies in the circle through the corners of a triangle, given by one of its sides.
   *
   * Distances are measured from one of the two points closest to each other. From a point far away, rounding
   * errors would hide the small distances between points that nearly coincide.
   */
  private isInCircle(side: number, point: number): boolean {
    const { xs, ys, starts } = this
    const corners = [starts[side], starts[next(side)], starts[previous(side)], point]
    let origin = 3
    let shortest = Infinity
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 4; j++) {
        const distance = (xs[corners[i]] - xs[corners[j]]) ** 2 + (ys[corners[i]] - ys[corners[j]]) ** 2
        if (distance >= shortest) continue
        shortest = distance
        origin = j
      }
    }
    // Measured from the point itself, the result is positive inside. Trading places with a corner turns the sign
    const sign = origin === 3 ? 1 : -1
    const from = corners[origin]
    corners[origin] = point
    const [ax, ay] = [xs[corners[0]] - xs[from], ys[corners[0]] - ys[from]]
    const [bx, by] = [xs[corners[1]] - xs[from], ys[corners[1]] - ys[from]]
    const [cx, cy] = [xs[corners[2]] - xs[from], ys[corners[2]] - ys[from]]
    const [aa, bb, cc] = [ax * ax + ay * ay, bx * bx + by * by, cx * cx + cy * cy]
    return sign * (aa * (bx * cy - by * cx) + bb * (cx * ay - cy * ax) + cc * (ax * by - ay * bx)) > 0
  }

  private findCells(): Int32Array {
    const { cellsPerSide, toUnit } = this
    const cells = new Int32Array(cellsPerSide ** 2)
    let triangle = 0
    for (let row = 0; row < cellsPerSide; row++) {
      for (let column = 0; column < cellsPerSide; column++) {
        const x = ((column + 0.5) / cellsPerSide - 0.5) * toUnit.width
        const y = ((row + 0.5) / cellsPerSide - 0.5) * toUnit.height
        triangle = this.find(x, y, triangle)
        cells[row * cellsPerSide + column] = triangle
      }
    }
    return cells
  }

  private cellOf(px: number, py: number): number {
    const last = this.cellsPerSide - 1
    // Without a width or height the division gives no number, and the first row or column is as good as any
    const row = Math.floor((py / this.toUnit.height + 0.5) * this.cellsPerSide) || 0
    const column = Math.floor((px / this.toUnit.width + 0.5) * this.cellsPerSide) || 0
    return Math.min(Math.max(row, 0), last) * this.cellsPerSide + Math.min(Math.max(column, 0), last)
  }

  private findOutline(): void {
    const { count, starts, twins } = this
    for (let side = 0; side < 3 * this.triangleCount; side++) {
      const [from, to] = [starts[side], starts[next(side)]]
      if (from < count && to < count && starts[previous(twins[side])] >= count) this.outline.push([from, to])
    }
  }
}

/** The next and the previous side of the same triangle. */
function next(side: number): number {
  return side % 3 === 2 ? side - 2 : side + 1
}

function previous(side: number): number {
  return side % 3 === 0 ? side + 2 : side - 1
}

function range(values: ArrayLike<number>): [number, number] {
  let [low, high] = [Infinity, -Infinity]
  for (let i = 0; i < values.length; i++) {
    low = Math.min(low, values[i])
    high = Math.max(high, values[i])
  }
  return [low, high]
}
