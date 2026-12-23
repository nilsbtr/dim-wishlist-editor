/** Made of characters that need no escaping in a link. */
const toText = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

const digest = async (text: string) =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))

/** A random text that nobody can guess. */
export const createKey = (bytes = 32) => toText(crypto.getRandomValues(new Uint8Array(bytes)))

/**
 * The key for the view link. Whoever can edit can also give that link away, but it does not lead
 * back to the key it is made from.
 */
export const viewKeyOf = async (editKey: string) => toText(await digest(`view ${editKey}`))

/** What the server keeps of a key. It proves that somebody has the key, but not what it is. */
export const hashOf = async (key: string) =>
  [...(await digest(key))].map((byte) => byte.toString(16).padStart(2, '0')).join('')

/** Leads to a shared wishlist. Both parts stay behind "#", which browsers never send to a site. */
export const writeLink = (site: string, room: string, key: string) => `${site}/join#${room}.${key}`

export function readLink(hash: string) {
  const [, room, key] = /^#?([\w-]{22})\.([\w-]{43})$/.exec(hash) ?? []
  return room && key ? { room, key } : undefined
}
