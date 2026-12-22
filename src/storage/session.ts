import { DEFAULT_OPTIONS } from '../domain/dim/serialize.ts'
import type { RollContent } from '../domain/roll.ts'
import { db, type Published, type Roll, type Wishlist } from './db.ts'

export type Sheets = ReadonlyMap<number, Roll[]>

export interface SessionState {
  list: Wishlist
  sheets: Sheets
  canUndo: boolean
  canRedo: boolean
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
const RETRY_MS = 5000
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

/** Wishlists with changes that the browser refused to save. */
let unsaved: readonly ListSession[] = []
const unsavedListeners = new Set<() => void>()
export const getUnsaved = () => unsaved
export function subscribeToUnsaved(listener: () => void) {
  unsavedListeners.add(listener)
  return () => unsavedListeners.delete(listener)
}

/** Closing the page would lose the changes, so the browser asks first. */
const askBeforeLeaving = (event: BeforeUnloadEvent) => event.preventDefault()

function setUnsaved(session: ListSession, isUnsaved: boolean) {
  if (unsaved.includes(session) === isUnsaved) return
  unsaved = isUnsaved ? [...unsaved, session] : unsaved.filter((other) => other !== session)
  if (unsaved.length > 0) window.addEventListener('beforeunload', askBeforeLeaving)
  else window.removeEventListener('beforeunload', askBeforeLeaving)
  for (const listener of unsavedListeners) listener()
}

/**
 * An open wishlist. Everything is in memory, so edits show at once. Saving happens in the
 * background, one weapon at a time. What could not be saved is kept and saved with the next try.
 */
export class ListSession {
  #state: SessionState
  #past: Change[] = []
  #future: Change[] = []
  /** Saving and reading wait for each other. */
  #work: Promise<void> = Promise.resolve()
  /** The weapons whose rolls are not saved yet, also those that lost their last roll. */
  readonly #changed = new Set<number>()
  #isListChanged = false
  #isDeleted = false
  #retry: ReturnType<typeof setTimeout> | undefined
  readonly #listeners = new Set<() => void>()

  private constructor(list: Wishlist, sheets: Sheets) {
    this.#state = { list, sheets, canUndo: false, canRedo: false }
    getChannel().addEventListener('message', ({ data }) => {
      if (data === list.id) void this.#queue(() => this.#reload())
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
    this.#isListChanged = true
    for (const weapon of changed) this.#changed.add(weapon)
    void this.save()
  }

  /** Saves everything that is not saved yet. */
  save() {
    clearTimeout(this.#retry)
    return this.#queue(() => this.#save())
  }

  #queue(job: () => Promise<void>) {
    this.#work = this.#work
      .then(job)
      // One that fails must not hold up the others.
      .catch((error: unknown) => console.error('Could not read the wishlist', error))
    return this.#work
  }

  async #save() {
    // An earlier turn already took all changes along.
    if (!this.#isListChanged || this.#isDeleted) return
    const { list, sheets } = this.#state
    const changed = [...this.#changed]
    try {
      await db.transaction('rw', db.lists, db.sheets, async () => {
        // Another tab may have deleted the wishlist. An edit then brings back all of it.
        const isNew = (await db.lists.where('id').equals(list.id).count()) === 0
        await db.lists.put(list)
        for (const weapon of isNew ? sheets.keys() : changed) {
          const rolls = sheets.get(weapon)
          if (rolls) await db.sheets.put({ list: list.id, weapon, rolls })
          else await db.sheets.delete([list.id, weapon])
        }
      })
    } catch (error) {
      console.error('Could not save', error)
      if (this.#isDeleted) return
      setUnsaved(this, true)
      this.#retry = setTimeout(() => void this.save(), RETRY_MS)
      return
    }
    // The player may have gone on while it was saving.
    for (const weapon of changed)
      if (this.#state.sheets.get(weapon) === sheets.get(weapon)) this.#changed.delete(weapon)
    if (this.#state.list === list) this.#isListChanged = false
    setUnsaved(this, false)
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- not a window
    getChannel().postMessage(list.id)
  }

  /** Takes over what another tab saved. Changes of this tab that are not saved yet stay. */
  async #reload() {
    const content = await load(this.#state.list.id)
    if (!content) return
    const sheets = new Map(content.sheets)
    for (const weapon of this.#changed) {
      const rolls = this.#state.sheets.get(weapon)
      if (rolls) sheets.set(weapon, rolls)
      else sheets.delete(weapon)
    }
    this.#past = []
    this.#future = []
    const list = this.#isListChanged ? this.#state.list : content.list
    this.#update({ list: { ...list, ...totals(sheets) }, sheets })
  }

  /** Nothing of a deleted wishlist may come back by saving it once more. */
  forget() {
    this.#isDeleted = true
    clearTimeout(this.#retry)
    setUnsaved(this, false)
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

/** Everything in a wishlist, as the export needs it. */
export const contentOf = ({ list, sheets }: Pick<SessionState, 'list' | 'sheets'>) => ({
  ...list,
  rolls: [...sheets].flatMap(([weapon, rolls]) => rolls.map((roll) => ({ ...roll, weapon }))),
})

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

/** Deletes a wishlist and all of its rolls. Returns the way back. */
export async function deleteList(id: string) {
  const session = await openSession(id)
  session?.forget()
  sessions.delete(id)
  await db.transaction('rw', db.lists, db.sheets, async () => {
    await db.lists.delete(id)
    await db.sheets.where('list').equals(id).delete()
  })
  return async () => {
    if (session) await addList(session.getState())
  }
}

const addList = ({ list, sheets }: Pick<SessionState, 'list' | 'sheets'>) =>
  db.transaction('rw', db.lists, db.sheets, async () => {
    await db.lists.add(list)
    await db.sheets.bulkAdd(
      [...sheets].map(([weapon, rolls]) => ({ list: list.id, weapon, rolls })),
    )
  })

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
  await addList({ list, sheets })
  return list
}

/** A second wishlist with the same rolls, for example to try something. */
export async function duplicateList(id: string) {
  const session = await openSession(id)
  if (!session) return undefined
  const { list, sheets } = session.getState()
  const { description, options, recent = [] } = list
  const names = new Set((await db.lists.toArray()).map(({ name }) => name))
  const base = `${list.name} copy`
  let name = base
  for (let count = 2; names.has(name); count += 1) name = `${base} ${count}`
  return createList(name, { description, options, recent }, sheets)
}
