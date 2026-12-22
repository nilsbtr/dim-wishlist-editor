import { describe, expect, it } from 'vite-plus/test'

import { seal, unseal } from './cookies.server.ts'

describe('a sealed cookie', () => {
  const account = { login: 'guardian', token: 'secret-token' }
  const sealed = seal('secret', 'account', account)

  it('can only be read with the same secret and name', () => {
    expect(unseal('secret', 'account', sealed)).toEqual(account)
    expect(unseal('other', 'account', sealed)).toBeUndefined()
    expect(unseal('secret', 'sign-in', sealed)).toBeUndefined()
  })

  it('shows nothing of its content and never looks the same twice', () => {
    expect(Buffer.from(sealed, 'base64url').toString('latin1')).not.toContain('secret-token')
    expect(seal('secret', 'account', account)).not.toBe(sealed)
  })

  it('is refused after any change', () => {
    const bytes = Buffer.from(sealed, 'base64url')
    for (const index of [0, 12, 28, bytes.length - 1]) {
      const changed = Buffer.from(bytes)
      changed[index]! ^= 1
      expect(unseal('secret', 'account', changed.toString('base64url'))).toBeUndefined()
    }
    for (const broken of ['', 'a', sealed.slice(0, 20), 'not sealed at all'])
      expect(unseal('secret', 'account', broken)).toBeUndefined()
  })
})
