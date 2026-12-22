import { Dexie } from 'dexie'

import type { Armory } from '../domain/armory.ts'
import { readBackup } from '../domain/backup.ts'
import { createList, createRoll } from './session.ts'

const DATABASE = 'wishlist-editor'
const DONE = 'first-editor-copied'

/**
 * Copies the wishlists that the first version of this editor saved in this browser. It runs once,
 * so a copy that gets deleted stays deleted. The originals are never changed.
 */
export async function copyFromFirstEditor(armory: Armory) {
  if (localStorage.getItem(DONE)) return
  // A second tab waits here and then finds that the work is done.
  await navigator.locks.request(DONE, async () => {
    if (localStorage.getItem(DONE)) return
    if (await Dexie.exists(DATABASE)) await copyAll(armory)
    localStorage.setItem(DONE, new Date().toISOString())
  })
}

async function copyAll(armory: Armory) {
  const database = await new Dexie(DATABASE).open()
  try {
    const hasLists = database.tables.some(({ name }) => name === 'wishlists')
    const records: unknown[] = hasLists ? await database.table('wishlists').toArray() : []
    for (const record of records) {
      const list = readBackup(armory, record)
      if (!list) {
        console.error('A wishlist of the first editor could not be read', record)
        continue
      }
      const sheets = Map.groupBy(list.rolls, ({ weapon }) => weapon)
      await createList(
        list.name || 'Untitled wishlist',
        { description: list.description },
        new Map([...sheets].map(([weapon, rolls]) => [weapon, rolls.map(createRoll)])),
      )
    }
  } finally {
    database.close()
  }
}
