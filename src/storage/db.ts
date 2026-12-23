import { Dexie, type EntityTable, type Table } from 'dexie'

import type { ExportOptions } from '../domain/dim/serialize.ts'
import type { Roll } from '../domain/roll.ts'
import type { Publication } from '../domain/publication.ts'
import type { Change } from '../domain/sharing/messages.ts'
import type { Role } from '../domain/sharing/roles.ts'

export type { Roll } from '../domain/roll.ts'

export interface Published extends Publication {
  at: number
  /** The state of the wishlist that was published. A later change makes the link outdated. */
  updatedAt: number
}

export interface Wishlist {
  id: string
  name: string
  description: string
  options: ExportOptions
  createdAt: number
  updatedAt: number
  /** Totals for the overview, kept up to date with every save. */
  weapons: number
  rolls: number
  /** The weapons that were edited last, most recent first. */
  recent?: number[]
  published?: Published | undefined
}

/** All rolls of one weapon in one wishlist. The first roll has the highest priority. */
export interface SheetRecord {
  list: string
  weapon: number
  rolls: Roll[]
}

/** What this browser needs to keep a wishlist the same as on the sync server. */
export interface Share {
  list: string
  /** Where the server keeps it. */
  room: string
  role: Role
  /** Proves the role to the server. */
  key: string
  /** The keys for others. Whoever may only look at the wishlist has no other one to give away. */
  links: { edit?: string; view: string }
  /** This browser, for the server. */
  client: string
  /** The last version of the server that is in here. */
  version: number
}

/** A change that the server has not confirmed yet. Later ones have higher numbers. */
export type Waiting = Change & { list: string }
type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never
/** The database gives it its number. */
export type NewChange = WithoutId<Change> & { list: string }

class Database extends Dexie {
  lists!: EntityTable<Wishlist, 'id'>
  sheets!: Table<SheetRecord, [list: string, weapon: number]>
  shares!: EntityTable<Share, 'list'>
  outbox!: Table<Waiting, number, NewChange>

  constructor() {
    super('dim-wishlist-editor')
    this.version(1).stores({ lists: 'id, updatedAt', sheets: '[list+weapon], list' })
    this.version(2).stores({ shares: 'list, room', outbox: '++id, list' })
  }
}

export const db = new Database()
