import { readFileSync } from 'node:fs'

import { expect, it } from 'vite-plus/test'

const css = readFileSync(new URL('theme.css', import.meta.url), 'utf8')

type Oklch = [lightness: number, chroma: number, hue: number]

const COLOR = String.raw`oklch\(([\d.]+ [\d.]+ [\d.]+)\)`
const parse = (text: string) => text.split(' ').map(Number) as Oklch
const pairs = (pattern: RegExp) =>
  [...css.matchAll(pattern)].map(
    ([, name, light, dark]) => [name!, [parse(light!), parse(dark!)]] as const,
  )

/** Every color as [light, dark]. */
const TOKENS = new Map(
  pairs(new RegExp(String.raw`--([\w-]+): light-dark\(${COLOR}, ${COLOR}\);`, 'g')),
)
const TONES = pairs(
  new RegExp(String.raw`\[data-tone='(\w+)'\] \{\s*--tone: light-dark\(${COLOR}, ${COLOR}\);`, 'g'),
)

function luminance([lightness, chroma, hue]: Oklch) {
  const angle = (hue * Math.PI) / 180
  const [a, b] = [chroma * Math.cos(angle), chroma * Math.sin(angle)]
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const clamp = (value: number) => Math.min(Math.max(value, 0), 1)
  return (
    0.2126 * clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) +
    0.7152 * clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) +
    0.0722 * clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  )
}

function contrast(a: Oklch, b: Oklch) {
  const [low, high] = [luminance(a), luminance(b)].toSorted((x, y) => x - y)
  return (high! + 0.05) / (low! + 0.05)
}

const THEMES = ['light', 'dark']
const SURFACES = ['ground', 'well', 'card', 'float']

it.each([
  ['ink', SURFACES, 7],
  ['quiet', SURFACES, 4.5],
  ['accent-ink', SURFACES, 4.5],
  ['warn', SURFACES, 4.5],
  ['good', SURFACES, 4.5],
  ['trash', SURFACES, 4.5],
  ['on-accent', ['accent'], 7],
  // Bright buttons for deleting carry the page color as text.
  ['ground', ['trash'], 4.5],
])('%s is easy to read', (text, surfaces, minimum) => {
  for (const [theme, name] of THEMES.entries())
    for (const surface of surfaces)
      expect(
        contrast(TOKENS.get(text)![theme]!, TOKENS.get(surface)![theme]!),
        `${text} on ${surface}, ${name}`,
      ).toBeGreaterThanOrEqual(minimum)
})

it('keeps the colors of the game easy to read', () => {
  expect(TONES).toHaveLength(15)
  for (const [tone, colors] of TONES)
    for (const [theme, name] of THEMES.entries())
      for (const surface of SURFACES)
        expect(
          contrast(colors[theme]!, TOKENS.get(surface)![theme]!),
          `${tone} on ${surface}, ${name}`,
        ).toBeGreaterThanOrEqual(4.5)
})
