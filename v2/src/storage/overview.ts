import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'

import { db, type Wishlist } from './db.ts'

const PREVIEW = 6

export interface ListSummary extends Wishlist {
  /** A few weapons of the list, the last edited ones first. */
  preview: number[]
}

/** All wishlists, the last changed one first. */
async function loadOverview(): Promise<ListSummary[]> {
  const lists = (await db.lists.orderBy('updatedAt').toArray()).toReversed()
  return Promise.all(
    lists.map(async (list) => {
      const recent = list.recent ?? []
      const keys = await db.sheets.where('list').equals(list.id).limit(PREVIEW).primaryKeys()
      const preview = [...new Set([...recent, ...keys.map(([, weapon]) => weapon)])]
      return { ...list, preview: preview.slice(0, PREVIEW) }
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
