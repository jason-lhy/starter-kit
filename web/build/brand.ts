const WHITE = [255, 255, 255] as const
const DARK_CANVAS = [20, 23, 32] as const
const READABLE = 4.5

type Colour = readonly [number, number, number]

export interface Brand {
  fill: string
  fillHover: string
  textOnDark: string
  softOnLight: string
  softOnDark: string
}

function parse(hex: string): Colour {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!match) throw new Error(`app.config.json: "colour" must look like #4f46e5, not "${hex}".`)
  return [parseInt(match[1] ?? '', 16), parseInt(match[2] ?? '', 16), parseInt(match[3] ?? '', 16)]
}

function toHex(colour: Colour): string {
  return '#' + colour.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')
}

function mix(from: Colour, to: Colour, share: number): Colour {
  return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share]
}

function luminance(colour: Colour): number {
  const [red, green, blue] = colour.map((part) => {
    const share = part / 255
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

export function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(parse(first)), luminance(parse(second))].sort((a, b) => b - a) as [
    number,
    number,
  ]
  return (lighter + 0.05) / (darker + 0.05)
}

export function deriveBrand(hex: string): Brand {
  const brand = parse(hex)
  const soft = mix(brand, WHITE, 0.9)
  if (contrast(hex, toHex(WHITE)) < READABLE || contrast(hex, toHex(soft)) < READABLE) {
    throw new Error(`app.config.json: text on the colour ${hex} would be hard to read. Choose a darker one.`)
  }
  let onDark = brand
  while (contrast(toHex(onDark), toHex(mix(DARK_CANVAS, onDark, 0.18))) < READABLE) onDark = mix(onDark, WHITE, 0.08)
  return {
    fill: hex,
    fillHover: toHex(mix(brand, [0, 0, 0], 0.15)),
    textOnDark: toHex(onDark),
    softOnLight: toHex(soft),
    softOnDark: toHex(mix(DARK_CANVAS, onDark, 0.18)),
  }
}
