import { Dexie, type EntityTable, type Table } from 'dexie'

import type { ExportOptions } from '../domain/dim/serialize.ts'
import type { RollContent } from '../domain/roll.ts'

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
}

export interface Roll extends Omit<RollContent, 'weapon'> {
  id: string
}

/** All rolls of one weapon in one wishlist. The first roll has the highest priority. */
export interface SheetRecord {
  list: string
  weapon: number
  rolls: Roll[]
}

class Database extends Dexie {
  lists!: EntityTable<Wishlist, 'id'>
  sheets!: Table<SheetRecord, [list: string, weapon: number]>

  constructor() {
    super('dim-wishlist-editor')
    this.version(1).stores({ lists: 'id, updatedAt', sheets: '[list+weapon], list' })
  }
}

export const db = new Database()
