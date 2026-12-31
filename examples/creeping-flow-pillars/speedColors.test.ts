import { describe, expect, it } from 'vitest'
import { COLOR_SCALES, speedColors, speedGradient, type ColorScale } from './speedColors.js'

/** The contrast between two colours, as WCAG defines it: from 1 (the same) to 21 (black on white). */
function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

function luminance(color: string): number {
  const channels = color.startsWith('#')
    ? [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16))
    : color.match(/\d+/g)!.map(Number)
  const [r, g, b] = channels.map((channel) => {
    const part = channel / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const scales = Object.entries<ColorScale>(COLOR_SCALES)
const parts = Array.from({ length: 101 }, (_, i) => i / 100)

describe.each(scales)('the colour scale %s', (_name, scale) => {
  const colorOf = speedColors(scale)

  it('can be seen on its background at every speed', () => {
    for (const part of parts) expect(contrast(colorOf(part), scale.background), `at ${part}`).toBeGreaterThan(2)
  })

  it('starts and ends with the same colours as the legend', () => {
    const ends = [scale.stops[0], scale.stops[scale.stops.length - 1]]
    expect(contrast(colorOf(0), ends[0])).toBeCloseTo(1, 5)
    expect(contrast(colorOf(1), ends[1])).toBeCloseTo(1, 5)
    expect(speedGradient(scale)).toContain(`${ends[0]}, `)
    expect(speedGradient(scale)).toContain(`, ${ends[1]})`)
  })

  it('stays within its colours beyond the ends', () => {
    expect(colorOf(-1)).toBe(colorOf(0))
    expect(colorOf(2)).toBe(colorOf(1))
  })
})

it.each(['blue', 'viridis', 'heat', 'grey'] as const)('%s gets steadily darker or brighter', (name) => {
  const steps = parts.map((part) => luminance(speedColors(COLOR_SCALES[name])(part)))
  const sign = Math.sign(steps[100] - steps[0])
  for (let i = 1; i < steps.length; i++) expect(sign * (steps[i] - steps[i - 1])).toBeGreaterThanOrEqual(0)
})
