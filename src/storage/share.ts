import { diffRolls } from '../domain/sharing/changes.ts'
import { createKey, hashOf, readLink, viewKeyOf, writeLink } from '../domain/sharing/keys.ts'
import { PROTOCOL } from '../domain/sharing/limits.ts'
import {
  type Content,
  isShareable,
  readContent,
  readRefusal,
  type Refusal,
  type Request,
} from '../domain/sharing/messages.ts'
import { mayEdit, type Role } from '../domain/sharing/roles.ts'
import { db, type NewChange, type Share } from './db.ts'
import { createList, type ListSession, openSession } from './session.ts'
import { SYNC_URL } from './sync-server.ts'

export class ShareError extends Error {
  readonly reason: Refusal | 'offline'

  constructor(reason: Refusal | 'offline') {
    super(reason)
    this.reason = reason
  }
}

type Question = Request extends infer T ? (T extends unknown ? Omit<T, 'protocol'> : never) : never

async function ask(room: string, question: Question) {
  let response: Response
  try {
    response = await fetch(`${SYNC_URL}/lists/${room}`, {
      method: 'POST',
      body: JSON.stringify({ protocol: PROTOCOL, ...question }),
    })
  } catch {
    throw new ShareError('offline')
  }
  const text = await response.text()
  if (!response.ok) throw new ShareError(readRefusal(text)?.reason ?? 'failed')
  return text
}

const NAME = 'your-name'

/** What the others see. Every wishlist gets the same name, and none has to have one. */
export const readName = () => localStorage.getItem(NAME) ?? ''
export function saveName(name: string) {
  if (name) localStorage.setItem(NAME, name)
  else localStorage.removeItem(NAME)
}

/** The address for others. */
export const linkOf = ({ room }: Share, key: string) => writeLink(location.origin, room, key)

/** Both keys for others, and what the server gets to know of them. */
async function createLinks() {
  const edit = createKey()
  const links = { edit, view: await viewKeyOf(edit) }
  return { links, hashes: { edit: await hashOf(edit), view: await hashOf(links.view) } }
}

/**
 * Shares a wishlist. The server starts with an empty one, and everything in it follows like any
 * other change.
 */
export async function shareList(session: ListSession) {
  await session.save()
  const { list, sheets } = session.getState()
  const { name, description } = list
  const content = [...sheets].map(([weapon, rolls]) => ({ weapon, rolls }))
  if (!isShareable({ name, description }, content)) throw new ShareError('too-large')

  const [room, key] = [createKey(16), createKey()]
  const { links, hashes } = await createLinks()
  await ask(room, { do: 'create', owner: await hashOf(key), ...hashes })
  await db.transaction('rw', db.sheets, db.shares, db.outbox, async () => {
    // Another tab can have been faster.
    if (await db.shares.get(list.id)) return
    const records = await db.sheets.where('list').equals(list.id).toArray()
    await db.shares.add({
      list: list.id,
      room,
      role: 'owner',
      key,
      links,
      client: createKey(16),
      version: 0,
    })
    await db.outbox.bulkAdd([
      { list: list.id, details: { name, description } },
      ...records.map(({ weapon, rolls }): NewChange => ({
        list: list.id,
        weapon,
        steps: diffRolls([], rolls),
      })),
    ])
  })
  await session.refresh([])
}

/** Replaces the links. Everybody who came with an old one keeps a copy of their own. */
export async function resetLinks(session: ListSession) {
  const { share } = session.getState()
  if (!share) return
  const { links, hashes } = await createLinks()
  await ask(share.room, { do: 'reset', key: share.key, ...hashes })
  await db.shares.update(share.list, { links })
  await session.refresh([])
}

/** Ends the sharing for everybody. All of them keep a copy of their own. */
export async function stopSharing(session: ListSession) {
  const { share } = session.getState()
  if (!share) return
  await ask(share.room, { do: 'stop', key: share.key }).catch((error: unknown) => {
    // Then it has already ended.
    if (!(error instanceof ShareError) || error.reason !== 'gone') throw error
  })
  await forgetShare(session)
}

/** From now on the wishlist is one of this browser alone. */
export async function forgetShare(session: ListSession) {
  const { id } = session.getState().list
  await db.transaction('rw', db.shares, db.outbox, async () => {
    await db.shares.delete(id)
    await db.outbox.where('list').equals(id).delete()
  })
  await session.refresh([])
}

/** What a link leads to: a wishlist that is already here, or one that can be added. */
export type Found = { list: string } | { room: string; key: string; content: Content }

export async function openLink(hash: string): Promise<Found> {
  const link = readLink(hash)
  if (!link) throw new ShareError('gone')
  const { room, key } = link
  const known = await db.shares.where('room').equals(room).first()
  // The one for looking at it is of no use to somebody who can do more.
  if (known && (known.role === 'owner' || [known.key, known.links.view].includes(key)))
    return { list: known.list }
  const content = readContent(await ask(room, { do: 'read', key }))
  if (!content) throw new ShareError('version')
  if (!known) return { room, key, content }

  // The wishlist stays the same one, but from now on it goes by the new key.
  const session = await openSession(known.list)
  if (!session) return { room, key, content }
  if (mayEdit(known.role) && !mayEdit(content.role)) {
    await forgetShare(session)
    return { room, key, content }
  }
  const { role } = content
  await db.shares.update(known.list, { role, key, links: await linksFrom(role, key) })
  await session.refresh([])
  return { list: known.list }
}

const linksFrom = async (role: Role, key: string): Promise<Share['links']> =>
  mayEdit(role) ? { edit: key, view: await viewKeyOf(key) } : { view: key }

/** Adds a shared wishlist to those of this browser. Returns its id. */
export async function joinList(found: Found) {
  if ('list' in found) return found.list
  const { room, key, content } = found
  const { version, role, details } = content
  const { id } = await createList(
    details.name ?? 'Shared wishlist',
    { description: details.description ?? '' },
    new Map(content.sheets.map(({ weapon, rolls }) => [weapon, rolls])),
    { room, key, links: await linksFrom(role, key), role, version, client: createKey(16) },
  )
  return id
}
