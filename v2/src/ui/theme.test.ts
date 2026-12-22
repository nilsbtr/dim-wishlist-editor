import { readFileSync } from 'node:fs'

import { expect, it } from 'vite-plus/test'

const css = readFileSync(new URL('theme.css', import.meta.url), 'utf8')
const tokens = new Map(
  [...css.matchAll(/--color-([\w-]+): (?:light-dark\((#\w+), (#\w+)\)|(#\w+));/g)].map(
    ([, name, light, dark, both]) => [name!, [light ?? both!, dark ?? both!] as const],
  ),
)

function luminance(hex: string) {
  const full = hex.length === 4 ? hex.replaceAll(/[^#]/g, '$&$&') : hex
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = Number.parseInt(full.slice(at, at + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function contrast(a: string, b: string, theme: number) {
  const [low, high] = [a, b]
    .map((name) => luminance(tokens.get(name)![theme]!))
    .toSorted((x, y) => x - y)
  return (high! + 0.05) / (low! + 0.05)
}

const TEXT = ['ink', 'quiet', 'good', 'trash', 'enhanced']
const ELEMENTS = ['arc', 'solar', 'void', 'stasis', 'strand']

it.each([
  ['light', 0],
  ['dark', 1],
] as const)('text is easy to read in the %s theme', (_, theme) => {
  for (const surface of ['ground', 'raised'])
    for (const text of [...TEXT, ...ELEMENTS])
      expect(contrast(text, surface, theme), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5)
})

it.each([
  ['light', 0],
  ['dark', 1],
] as const)('perk icons stand out in the %s theme', (_, theme) => {
  for (const disc of ['disc', 'good-disc', 'trash-disc'])
    expect(contrast('glyph', disc, theme), disc).toBeGreaterThanOrEqual(3)
})
