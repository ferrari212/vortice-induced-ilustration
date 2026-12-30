/** The colours of the channel around the particles. */
interface Surface {
  background: string
  pillars: string
  mesh: string
}

const LIGHT: Surface = { background: '#ffffff', pillars: '#c9d1d9', mesh: '#295773' }
/** For scales in which the fast end is bright, and would be lost on white. */
const DARK: Surface = { background: '#0b1624', pillars: '#4a5b6d', mesh: '#8aa6bf' }

/** How speeds are shown. The page lists the scales in this order. */
export interface ColorScale extends Surface {
  /** The name in the list. */
  label: string
  /** What to know before choosing it. */
  hint: string
  /** The colours from slow to fast, at equal steps, as #rrggbb. */
  stops: readonly string[]
}

export const COLOR_SCALES = {
  blue: {
    ...LIGHT,
    label: 'Blue',
    hint: 'Darker is faster. Easy to read, also for colour-blind people.',
    stops: ['#8aa6bf', '#295773', '#011c40'],
  },
  greenToRed: {
    ...LIGHT,
    label: 'Green to red',
    hint: 'Green is slow, red is fast. Hard to read with red-green colour blindness.',
    stops: ['#1a9850', '#7fae1f', '#e0a100', '#e0641a', '#c1121f'],
  },
  rainbow: {
    ...DARK,
    label: 'Rainbow (Turbo)',
    hint: 'The classic look of flow simulations: blue is slow, red is fast. Its bands can look like sudden changes that are not in the flow.',
    stops: [
      ...['#4143a7', '#477bf2', '#33adf7', '#18dbc5', '#3cf58e', '#8bff4b'],
      ...['#c3f134', '#efcd3a', '#fe9e2f', '#f26014', '#d43305', '#a11201'],
    ],
  },
  viridis: {
    ...DARK,
    label: 'Viridis',
    hint: 'Brighter is faster, in even steps. Common in scientific papers, and readable for colour-blind people.',
    stops: ['#3b528b', '#2f6b8e', '#26828e', '#1f988b', '#28ae80', '#4ec36b', '#84d44b', '#c2df23', '#fde725'],
  },
  heat: {
    ...DARK,
    label: 'Heat (Inferno)',
    hint: 'Brighter is faster. It looks like a thermal image, but it shows speed, not temperature.',
    stops: ['#84206b', '#a32c61', '#c33b4f', '#dd513a', '#f06f20', '#fa9207', '#fbba1f', '#f4e156', '#fcffa4'],
  },
  grey: {
    ...LIGHT,
    label: 'Grey',
    hint: 'Darker is faster. For reports printed in black and white.',
    stops: ['#9aa3ad', '#5b636c', '#14181d'],
  },
} satisfies Record<string, ColorScale>

export type ColorScaleName = keyof typeof COLOR_SCALES

/** The number of different colours. The library draws all particles of one colour at once, so fewer is faster. */
const STEPS = 32

/** Makes the function that gives the colour of a speed, given as a part of the highest speed (0 to 1). */
export function speedColors({ stops }: ColorScale): (part: number) => string {
  const palette = Array.from({ length: STEPS }, (_, step) => mix(stops, step / (STEPS - 1)))
  return (part) => palette[Math.round(Math.min(Math.max(part, 0), 1) * (STEPS - 1))]
}

/** The same colours as a CSS gradient, for the legend. */
export function speedGradient({ stops }: ColorScale): string {
  return `linear-gradient(to right, ${stops.join(', ')})`
}

function mix(stops: readonly string[], part: number): string {
  const position = part * (stops.length - 1)
  const index = Math.min(Math.floor(position), stops.length - 2)
  const [from, to] = [channels(stops[index]), channels(stops[index + 1])]
  const mixed = from.map((channel, i) => Math.round(channel + (to[i] - channel) * (position - index)))
  return `rgb(${mixed.join(' ')})`
}

function channels(hex: string): number[] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
}
