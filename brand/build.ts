/**
 * Builds the icon files and the picture for shared links from `src/ui/logo-shape.ts`.
 * Run `pnpm brand:build` after a change of the logo, then commit `public/`.
 */
import { readFile, writeFile } from 'node:fs/promises'

import { chromium } from '@playwright/test'

import { LOGO, LOGO_COLORS } from '../src/ui/logo-shape.ts'

const { size, column } = LOGO
const FLAT = { tile: '#f59e0b', part: '#17130e', socket: '#ffe9c7' }

const svg = (content: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${content}</svg>`

const sockets = (radius: number, fill: string) =>
  LOGO.sockets
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}"/>`)
    .join('')

/** For browser tabs: no columns and no gradients, because they only blur at this size. */
const tabIcon = svg(
  `<rect width="${size}" height="${size}" rx="${LOGO.corner}" fill="${FLAT.tile}"/>` +
    `<path d="${LOGO.part}" fill="${FLAT.part}"/>${sockets(4.3, FLAT.socket)}`,
)

interface IconOptions {
  corner?: number
  /** Makes room around the drawing where the system cuts off the edges. */
  scale?: number
}

/** The whole logo, as the app shows it. */
function icon({ corner = 0, scale = 1 }: IconOptions) {
  const stops = ([from, to]: readonly [string, string]) =>
    `<stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/>`
  const columns = LOGO.sockets.map(
    ([x]) =>
      `<rect x="${x - column.width / 2}" y="${column.top}" width="${column.width}" height="${column.height}" rx="${column.width / 2}" fill="${LOGO_COLORS.shade}" fill-opacity=".2"/>`,
  )
  const move = (size * (1 - scale)) / 2
  return svg(`<defs>
<linearGradient id="t" x2="0" y2="1">${stops(LOGO_COLORS.tile)}</linearGradient>
<linearGradient id="p" x2="0" y2="1">${stops(LOGO_COLORS.part)}</linearGradient>
<radialGradient id="s" cy=".35" r=".7">${stops(LOGO_COLORS.socket)}</radialGradient>
</defs>
<rect width="${size}" height="${size}" rx="${corner}" fill="url(#t)"/>
<g transform="translate(${move} ${move}) scale(${scale})">${columns.join('')}
<path d="${LOGO.part}" transform="translate(0 1.5)" fill="${LOGO_COLORS.shade}" fill-opacity=".4"/>
<path d="${LOGO.part}" fill="url(#p)"/>${sockets(LOGO.socketRadius, 'url(#s)')}</g>`)
}

const font = async (path: string) =>
  `url(data:font/woff2;base64,${await readFile(`node_modules/@fontsource-variable/${path}-latin-wght-normal.woff2`, 'base64')})`

const sharePicture = async () => `<!doctype html>
<style>
  @font-face { font-family: 'Brand Serif'; font-weight: 200 900; src: ${await font('source-serif-4/files/source-serif-4')} }
  @font-face { font-family: 'Brand Sans'; font-weight: 100 900; src: ${await font('inter/files/inter')} }
  body {
    margin: 0; padding: 0 84px 0 80px; box-sizing: border-box; width: 1200px; height: 630px;
    display: flex; align-items: center; justify-content: space-between;
    background: radial-gradient(38rem 34rem at 80% 50%, rgb(245 158 11 / .2), transparent 72%), #171717;
  }
  h1 { margin: 0; font: 700 96px/1.02 'Brand Serif'; letter-spacing: -.025em; color: #ededed }
  h1 span { color: ${FLAT.tile} }
  p { margin: 30px 0 0; font: 400 36px/1.36 'Brand Sans'; letter-spacing: -.01em; color: #bdbdbd }
  svg { flex: none; width: 370px; border-radius: 23.4%; box-shadow: 0 30px 90px rgb(245 158 11 / .26) }
</style>
<div>
  <h1>DIM Wishlist<br><span>Editor</span></h1>
  <p>Pick your Destiny 2 perks.<br>DIM marks the drops that match.</p>
</div>
${icon({ corner: LOGO.corner })}`

/** Puts PNG pictures into one ICO file, for programs that ask for `/favicon.ico`. */
function ico(pictures: { width: number; data: Buffer }[]) {
  const [HEAD, ENTRY] = [6, 16]
  const head = Buffer.alloc(HEAD + ENTRY * pictures.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pictures.length, 4)
  let offset = head.length
  for (const [index, { width, data }] of pictures.entries()) {
    const at = HEAD + ENTRY * index
    head.writeUInt8(width, at)
    head.writeUInt8(width, at + 1)
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(data.length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += data.length
  }
  return Buffer.concat([head, ...pictures.map(({ data }) => data)])
}

const browser = await chromium.launch()
const page = await browser.newPage()

async function picture(drawing: string, width: number) {
  await page.setViewportSize({ width, height: width })
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${drawing}`)
  return page.screenshot({ omitBackground: true })
}

const tabIcons = []
for (const width of [16, 32, 48]) tabIcons.push({ width, data: await picture(tabIcon, width) })
await writeFile('public/favicon.svg', `${tabIcon}\n`)
await writeFile('public/favicon.ico', ico(tabIcons))

const whole = icon({ corner: LOGO.corner })
await writeFile('public/icon-192.png', await picture(whole, 192))
await writeFile('public/icon-512.png', await picture(whole, 512))
// iOS rounds the corners. Android may cut out a circle, which everything has to fit into.
await writeFile('public/apple-touch-icon.png', await picture(icon({ scale: 0.9 }), 180))
await writeFile('public/icon-maskable.png', await picture(icon({ scale: 0.8 }), 512))

await page.setViewportSize({ width: 1200, height: 630 })
await page.setContent(await sharePicture())
await page.evaluate(() => document.fonts.ready)
await writeFile('public/share.png', await page.screenshot())
await browser.close()
