import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'

import type { Role } from '../domain/sharing/messages.ts'
import { db, type Roll, type Wishlist } from './db.ts'
import { SYNC_URL } from './sync-server.ts'

const PREVIEW = 6

export interface WeaponPreview {
  weapon: number
  /** The first of its rolls. */
  roll: Roll | undefined
}

export interface ListSummary extends Wishlist {
  /** A few weapons of the list, the last edited ones first. */
  preview: WeaponPreview[]
  /** Set if others can have it too. Whoever shared it is the only one who can end that. */
  shared: Role | undefined
}

/** All wishlists, the last changed one first. */
async function loadOverview(): Promise<ListSummary[]> {
  const lists = (await db.lists.orderBy('updatedAt').toArray()).toReversed()
  const shares = SYNC_URL ? await db.shares.toArray() : []
  const roles = new Map(shares.map(({ list, role }) => [list, role]))
  return Promise.all(
    lists.map(async (list) => {
      const recent = list.recent ?? []
      const keys = await db.sheets.where('list').equals(list.id).limit(PREVIEW).primaryKeys()
      const weapons = [...new Set([...recent, ...keys.map(([, weapon]) => weapon)])].slice(
        0,
        PREVIEW,
      )
      const sheets = await db.sheets.bulkGet(
        weapons.map((weapon): [string, number] => [list.id, weapon]),
      )
      const preview = weapons.map((weapon, index) => ({ weapon, roll: sheets[index]?.rolls[0] }))
      return { ...list, preview, shared: roles.get(list.id) }
    }),
  )
}

/** The wishlists in this browser, also after changes in another tab. Undefined while loading. */
export function useOverview() {
  const [lists, setLists] = useState<ListSummary[]>()
  useEffect(() => {
    const subscription = liveQuery(loadOverview).subscribe({
      next: setLists,
      error: (error) => console.error('Could not read the wishlists', error),
    })
    return () => subscription.unsubscribe()
  }, [])
  return lists
}
