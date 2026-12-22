import { readFileSync } from 'node:fs'

import { expect, it } from 'vite-plus/test'

const css = readFileSync(new URL('theme.css', import.meta.url), 'utf8')

type Oklch = [lightness: number, chroma: number, hue: number]
interface Atmosphere {
  hue: number
  tint: number
  glows: [light: Oklch, dark: Oklch]
}

const numbers = (text: string) => text.match(/[\d.]+/g)!.map(Number) as Oklch

/** The hue, tint and light of every element, as written in the stylesheet. */
const ATMOSPHERES = [
  ...css.matchAll(
    /([^{}]+)\{\s*--hue: ([\d.]+);\s*--tint: ([\d.]+);\s*--glow-dark: (.+);\s*--glow-light: (.+);\s*\}/g,
  ),
].map(([, selector, hue, tint, dark, light]) => {
  const name = /data-(?:element|verdict)='(\w+)'/.exec(selector!)?.[1] ?? 'Kinetic'
  const glows: Atmosphere['glows'] = [numbers(light!), numbers(dark!)]
  return [name, { hue: Number(hue), tint: Number(tint), glows }] as const
})

/** All colors that are mixed from an atmosphere, as [light, dark]. */
const TOKENS = new Map(
  [
    ...css.matchAll(
      /--([\w-]+): light-dark\(\s*(oklch\((?:[^()]|\([^()]*(?:\([^()]*\)[^()]*)*\))*\)),\s*(oklch\((?:[^()]|\([^()]*(?:\([^()]*\)[^()]*)*\))*\))\s*\)/g,
    ),
  ].map(([, name, light, dark]) => [name!, [light!, dark!]]),
)

function resolve(name: string, { hue, tint, glows }: Atmosphere, theme: number): Oklch {
  if (name === 'light') return glows[theme]!
  const text = TOKENS.get(name)![theme]!
  const scaled = text.replaceAll(/calc\(var\(--tint\) \* ([\d.]+)\)/g, (_, factor) =>
    String(tint * Number(factor)),
  )
  return numbers(scaled.replace('var(--tint)', String(tint)).replace('var(--hue)', String(hue)))
}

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

const THEMES = ['light', 'dark']
const PAIRS: [text: string, surfaces: string[], minimum: number][] = [
  ['ink', ['ground', 'deep', 'raised'], 7],
  ['quiet', ['ground', 'deep', 'raised'], 4.5],
  ['light', ['ground', 'deep', 'raised'], 4.5],
  ['trash', ['ground', 'deep', 'raised'], 4.5],
  ['enhanced', ['raised'], 4.5],
  ['on-light', ['light'], 4.5],
]

it('knows every element', () => {
  expect(ATMOSPHERES.map(([name]) => name)).toEqual([
    'Kinetic',
    'Arc',
    'Solar',
    'Void',
    'Stasis',
    'Strand',
    'trash',
  ])
  expect(TOKENS.size).toBe(10)
})

it.each(ATMOSPHERES)('%s keeps everything easy to read', (_, atmosphere) => {
  for (const [theme, themeName] of THEMES.entries())
    for (const [text, surfaces, minimum] of PAIRS)
      for (const surface of surfaces) {
        const [low, high] = [text, surface]
          .map((name) => luminance(resolve(name, atmosphere, theme)))
          .toSorted((a, b) => a - b)
        const contrast = (high! + 0.05) / (low! + 0.05)
        expect(contrast, `${text} on ${surface}, ${themeName}`).toBeGreaterThanOrEqual(minimum)
      }
})
