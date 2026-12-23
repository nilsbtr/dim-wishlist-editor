import { expect, it } from 'vite-plus/test'

import { createKey, hashOf, readLink, viewKeyOf, writeLink } from './keys.ts'

it('writes links that it can read again', async () => {
  const [room, key] = [createKey(16), createKey()]
  for (const secret of [key, await viewKeyOf(key)]) {
    const link = new URL(writeLink('https://example.com', room, secret))
    expect(link.pathname).toBe('/join')
    expect(readLink(link.hash)).toEqual({ room, key: secret })
  }
  for (const broken of ['', '#', `#${room}`, `#${room}.${key}x`, `#${room}.${key.slice(1)}`])
    expect(readLink(broken)).toBeUndefined()
})

it('makes one view key of an edit key, which is not what the server stores', async () => {
  const key = createKey()
  const view = await viewKeyOf(key)
  expect(await viewKeyOf(key)).toBe(view)
  expect(await viewKeyOf(createKey())).not.toBe(view)
  expect(new Set([view, await hashOf(key), await hashOf(view)]).size).toBe(3)
})
