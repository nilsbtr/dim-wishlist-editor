import { readFileSync } from 'node:fs'

import { expect, it } from 'vite-plus/test'

import { LOGO } from './logo-shape.ts'

it('has an icon file with the same shape', () => {
  const icon = readFileSync('public/favicon.svg', 'utf8')
  expect(icon, 'run `pnpm brand:build`').toContain(LOGO.part)
  for (const [x, y] of LOGO.sockets) expect(icon).toContain(`cx="${x}" cy="${y}"`)
})
