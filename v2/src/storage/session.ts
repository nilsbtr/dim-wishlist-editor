import { DEFAULT_OPTIONS } from '../domain/dim/serialize.ts'
import type { RollContent } from '../domain/roll.ts'
import { db, type Published, type Roll, type Wishlist } from './db.ts'

export type Sheets = ReadonlyMap<number, Roll[]>

export interface SessionState {
  list: Wishlist
  sheets: Sheets
  canUndo: boolean
  canRedo: boolean
  /** Set while the browser refuses to save, for example because the disk is full. */
  saveFailed: boolean
}

interface Change {
  before: Sheets
  after: Sheets
  /** The weapon that was open. Undoing the change leads back to it. */
  from: number
  /** Changes with the same key in quick succession become one step, such as typing notes. */
  key: string | undefined
  at: number
}

const MERGE_MS = 1500
const HISTORY = 200
const RECENT = 12

export const createRoll = (content: Partial<RollContent> = {}): Roll => ({
  id: crypto.randomUUID(),
  verdict: content.verdict ?? 'good',
  usage: content.usage ?? '',
  notes: content.notes ?? '',
  perks: content.perks ?? {},
})

/**
 * Tells other tabs that a wishlist changed. Opened on first use, because an open channel would keep
 * the server process alive.
 */
let channel: BroadcastChannel | undefined
const getChannel = () => (channel ??= new BroadcastChannel('dim-wishlist-editor'))

/**
 * An open wishlist. Everything is in memory, so edits show at once. Saving happens in the
 * background, one weapon at a time.
 */
export class ListSession {
  #state: SessionState
  #past: Change[] = []
  #future: Change[] = []
  #saving: Promise<void> = Promise.resolve()
  readonly #listeners = new Set<() => void>()

  private constructor(list: Wishlist, sheets: Sheets) {
    this.#state = { list, sheets, canUndo: false, canRedo: false, saveFailed: false }
    getChannel().addEventListener('message', ({ data }) => {
      if (data === list.id) void this.#reload()
    })
  }

  static async open(id: string): Promise<ListSession | undefined> {
    const content = await load(id)
    return content && new ListSession(content.list, content.sheets)
  }

  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  readonly getState = () => this.#state

  /**
   * Replaces the rolls of the open weapon and maybe of others. An empty array removes a weapon from
   * the list.
   */
  setRolls(from: number, changes: Iterable<[weapon: number, rolls: Roll[]]>, key?: string) {
    const after = new Map(changes)
    const before = new Map([...after.keys()].map((weapon) => [weapon, this.rolls(weapon)]))
    const last = this.#past.at(-1)
    const at = Date.now()
    if (key !== undefined && last?.key === key && at - last.at < MERGE_MS)
      this.#past[this.#past.length - 1] = { ...last, after, at }
    else this.#past = [...this.#past.slice(1 - HISTORY), { before, after, from, key, at }]
    this.#future = []
    this.#apply(after, from)
  }

  rolls(weapon: number): Roll[] {
    return this.#state.sheets.get(weapon) ?? []
  }

  /** Returns the weapon to show, so the player sees what happened. */
  undo(): number | undefined {
    const change = this.#past.pop()
    if (!change) return undefined
    this.#future.push(change)
    this.#apply(change.before, change.from)
    return change.from
  }

  redo(): number | undefined {
    const change = this.#future.pop()
    if (!change) return undefined
    // Later typing must not merge into a step that was redone.
    this.#past.push({ ...change, key: undefined })
    this.#apply(change.after, change.from)
    return change.from
  }

  setDetails(details: Partial<Pick<Wishlist, 'name' | 'description' | 'options'>>) {
    this.#commit({ ...this.#state.list, ...details }, this.#state.sheets, [])
  }

  /** Remembers the link of the wishlist. This is not a change of its content. */
  setPublished(published: Published | undefined) {
    this.#store({ ...this.#state.list, published }, this.#state.sheets, [])
  }

  #apply(changes: Sheets, from: number) {
    const sheets = new Map(this.#state.sheets)
    for (const [weapon, rolls] of changes)
      if (rolls.length > 0) sheets.set(weapon, rolls)
      else sheets.delete(weapon)
    const { list } = this.#state
    // Copying rolls to other versions is not the same as working on them.
    const recent = [from, ...(list.recent ?? []).filter((weapon) => weapon !== from)]
      .filter((weapon) => sheets.has(weapon) || !changes.has(weapon))
      .slice(0, RECENT)
    this.#commit({ ...list, recent }, sheets, [...changes.keys()])
  }

  #commit(details: Wishlist, sheets: Sheets, changed: number[]) {
    this.#store({ ...details, ...totals(sheets), updatedAt: Date.now() }, sheets, changed)
  }

  #store(list: Wishlist, sheets: Sheets, changed: number[]) {
    this.#update({ list, sheets })
    this.#saving = this.#saving.then(() => this.#save(list, sheets, changed))
  }

  async #save(list: Wishlist, sheets: Sheets, changed: number[]) {
    try {
      await db.transaction('rw', db.lists, db.sheets, async () => {
        await db.lists.put(list)
        for (const weapon of changed) {
          const rolls = sheets.get(weapon)
          if (rolls) await db.sheets.put({ list: list.id, weapon, rolls })
          else await db.sheets.delete([list.id, weapon])
        }
      })
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- not a window
      getChannel().postMessage(list.id)
      if (this.#state.saveFailed) this.#update({ saveFailed: false })
    } catch (error) {
      console.error('Could not save', error)
      this.#update({ saveFailed: true })
    }
  }

  async #reload() {
    const content = await load(this.#state.list.id)
    if (!content) return
    this.#past = []
    this.#future = []
    this.#update(content)
  }

  #update(changes: Partial<SessionState>) {
    this.#state = {
      ...this.#state,
      ...changes,
      canUndo: this.#past.length > 0,
      canRedo: this.#future.length > 0,
    }
    for (const listener of this.#listeners) listener()
  }
}

const totals = (sheets: Sheets) => ({
  weapons: sheets.size,
  rolls: [...sheets.values()].reduce((sum, rolls) => sum + rolls.length, 0),
})

async function load(id: string) {
  const [list, records] = await Promise.all([
    db.lists.get(id),
    db.sheets.where('list').equals(id).toArray(),
  ])
  return (
    list && {
      // Wishlists from before an option existed get its default.
      list: { ...list, options: { ...DEFAULT_OPTIONS, ...list.options } },
      sheets: new Map(records.map(({ weapon, rolls }) => [weapon, rolls])),
    }
  )
}

const sessions = new Map<string, Promise<ListSession | undefined>>()

/** Opens a wishlist once per tab, so its undo history survives moving between pages. */
export async function openSession(id: string) {
  const session = sessions.get(id) ?? ListSession.open(id)
  sessions.set(id, session)
  const opened = await session
  if (!opened) sessions.delete(id)
  return opened
}

/** Deletes a wishlist and all of its rolls. There is no way back. */
export async function deleteList(id: string) {
  sessions.delete(id)
  await db.transaction('rw', db.lists, db.sheets, async () => {
    await db.lists.delete(id)
    await db.sheets.where('list').equals(id).delete()
  })
}

export async function createList(
  name: string,
  content: Partial<Wishlist> = {},
  sheets: Sheets = new Map(),
) {
  const now = Date.now()
  const list: Wishlist = {
    description: '',
    options: DEFAULT_OPTIONS,
    ...content,
    ...totals(sheets),
    id: crypto.randomUUID(),
    name,
    createdAt: now,
    updatedAt: now,
  }
  await db.transaction('rw', db.lists, db.sheets, async () => {
    await db.lists.add(list)
    await db.sheets.bulkAdd(
      [...sheets].map(([weapon, rolls]) => ({ list: list.id, weapon, rolls })),
    )
  })
  return list
}
