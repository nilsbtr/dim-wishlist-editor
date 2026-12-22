import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'

import { getCookie, getRequestProtocol, setCookie } from '@tanstack/react-start/server'
import type * as z from 'zod'

const ALGORITHM = 'aes-256-gcm'
const NONCE_BYTES = 12
const TAG_BYTES = 16

/** Every cookie has its own key, so one can never be passed off as another. */
const keyFor = (secret: string, cookie: string) =>
  Buffer.from(hkdfSync('sha256', secret, '', cookie, 32))

export function seal(secret: string, cookie: string, value: unknown): string {
  const nonce = randomBytes(NONCE_BYTES)
  const cipher = createCipheriv(ALGORITHM, keyFor(secret, cookie), nonce)
  const content = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
  return Buffer.concat([nonce, cipher.getAuthTag(), content]).toString('base64url')
}

/** Returns undefined if the text was changed or sealed with another secret. */
export function unseal(secret: string, cookie: string, sealed: string): unknown {
  try {
    const bytes = Buffer.from(sealed, 'base64url')
    const nonce = bytes.subarray(0, NONCE_BYTES)
    const tag = bytes.subarray(NONCE_BYTES, NONCE_BYTES + TAG_BYTES)
    const decipher = createDecipheriv(ALGORITHM, keyFor(secret, cookie), nonce, {
      authTagLength: TAG_BYTES,
    }).setAuthTag(tag)
    const content = bytes.subarray(NONCE_BYTES + TAG_BYTES)
    return JSON.parse(Buffer.concat([decipher.update(content), decipher.final()]).toString('utf8'))
  } catch {
    return undefined
  }
}

/** Reads a cookie that only this server can read and write. */
export function readSecretCookie<T>(secret: string, name: string, schema: z.ZodType<T>) {
  const sealed = getCookie(name)
  return sealed ? schema.safeParse(unseal(secret, name, sealed)).data : undefined
}

export function writeSecretCookie(secret: string, name: string, value: unknown, seconds: number) {
  setCookie(name, seal(secret, name, value), {
    httpOnly: true,
    secure: getRequestProtocol() === 'https',
    sameSite: 'lax',
    path: '/',
    maxAge: seconds,
  })
}
