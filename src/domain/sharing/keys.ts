/** A random text that nobody can guess, made of characters that need no escaping in a link. */
export const createKey = (bytes = 32) =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(bytes))))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

/** What the server keeps of a key. It proves that somebody has the key, but not what it is. */
export async function hashOf(key: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Leads to a shared wishlist. Both parts stay behind "#", which browsers never send to a site. */
export const writeLink = (site: string, room: string, key: string) => `${site}/join#${room}.${key}`

export function readLink(hash: string) {
  const [, room, key] = /^#?([\w-]{22})\.([\w-]{43})$/.exec(hash) ?? []
  return room && key ? { room, key } : undefined
}
