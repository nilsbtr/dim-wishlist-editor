import { DEFAULT_OPTIONS } from '../domain/dim/serialize.ts'
import type { RollContent } from '../domain/roll.ts'
import { applySteps, diffRolls, revertRolls, type RollStep } from '../domain/sharing/changes.ts'
import { db, type Published, type Roll, type Wishlist } from './db.ts'

export type Sheets = ReadonlyMap<number, Roll[]>

export interface SessionState {
  list: Wishlist
  sheets: Sheets
  canUndo: boolean
  canRedo: boolean
}

/** What a change makes of the rolls of a weapon, whatever they are by then. */
export type RollsChange = (rolls: Roll[]) => Roll[]

/**
 * A step of the undo history. It only knows what this change did, so taking it back leaves alone
 * what has been changed elsewhere.
 */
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

/** Tells other tabs which weapons of a wishlist were saved. */
interface SavedMessage {
  list: string
  weapons: number[]
}

/** Opened on first use, because an open channel would keep the server process alive. */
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
  /** What is not saved yet, oldest first. */
  #unsaved: { weapon: number; steps: RollStep[] }[] = []
  #unsavedDetails: Partial<Wishlist> = {}
  #isDeleted = false
  #retry: ReturnType<typeof setTimeout> | undefined
  readonly #listeners = new Set<() => void>()

  private constructor(list: Wishlist, sheets: Sheets) {
    this.#state = { list, sheets, canUndo: false, canRedo: false }
    getChannel().addEventListener('message', ({ data }: MessageEvent<SavedMessage>) => {
      if (data.list === list.id) void this.#queue(() => this.#reload(data.weapons))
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
   * Changes the rolls of the open weapon and maybe of others. A weapon without rolls leaves the
   * list.
   */
  setRolls(from: number, changes: Iterable<[weapon: number, change: RollsChange]>, key?: string) {
    const before = new Map<number, Roll[]>()
    const after = new Map<number, Roll[]>()
    for (const [weapon, change] of changes) {
      const rolls = this.rolls(weapon)
      const next = change(rolls)
      if (diffRolls(rolls, next).length === 0) continue
      before.set(weapon, rolls)
      after.set(weapon, next)
    }
    if (after.size === 0) return
    this.#remember({ before, after, from, key, at: Date.now() })
    this.#future = []
    this.#apply(after, from)
  }

  #remember(change: Change) {
    const last = this.#past.at(-1)
    if (change.key === undefined || last?.key !== change.key || change.at - last.at >= MERGE_MS) {
      this.#past = [...this.#past.slice(1 - HISTORY), change]
      return
    }
    // Only the own steps go on top, because somebody else can have changed the rolls in between.
    const before = new Map([...change.before, ...last.before])
    const after = new Map(last.after)
    for (const [weapon, rolls] of change.after) {
      const steps = diffRolls(change.before.get(weapon)!, rolls)
      after.set(weapon, applySteps(after.get(weapon) ?? before.get(weapon)!, steps))
    }
    this.#past[this.#past.length - 1] = { ...change, before, after }
  }

  rolls(weapon: number): Roll[] {
    return this.#state.sheets.get(weapon) ?? []
  }

  /** Returns the weapon to show, so the player sees what happened. */
  undo(): number | undefined {
    return this.#step(this.#past, this.#future, 'after', 'before')
  }

  redo(): number | undefined {
    return this.#step(this.#future, this.#past, 'before', 'after')
  }

  /** Takes the last change of one side back that still makes a difference. */
  #step(from: Change[], to: Change[], start: 'before' | 'after', goal: 'before' | 'after') {
    for (let change = from.pop(); change; change = from.pop()) {
      const previous = new Map<number, Roll[]>()
      const changes = new Map<number, Roll[]>()
      for (const [weapon, target] of change[goal]) {
        const rolls = this.rolls(weapon)
        const next = revertRolls(rolls, target, change[start].get(weapon) ?? [])
        if (next === rolls) continue
        previous.set(weapon, rolls)
        changes.set(weapon, next)
      }
      if (changes.size === 0) continue
      // The way back only knows what really happened now, not what was left out. And later typing
      // must not merge into a step that was redone.
      to.push({ ...change, [start]: previous, [goal]: changes, key: undefined })
      this.#apply(changes, change.from)
      return change.from
    }
    this.#update({})
    return undefined
  }

  setDetails(details: Partial<Pick<Wishlist, 'name' | 'description' | 'options'>>) {
    this.#store({ ...details, updatedAt: Date.now() })
  }

  /** Remembers the link of the wishlist. This is not a change of its content. */
  setPublished(published: Published | undefined) {
    this.#store({ published })
  }

  #apply(changes: Sheets, from: number) {
    const sheets = new Map(this.#state.sheets)
    for (const [weapon, rolls] of changes) {
      this.#unsaved.push({ weapon, steps: diffRolls(this.rolls(weapon), rolls) })
      if (rolls.length > 0) sheets.set(weapon, rolls)
      else sheets.delete(weapon)
    }
    // Copying rolls to other versions is not the same as working on them.
    const recent = [from, ...(this.#state.list.recent ?? []).filter((weapon) => weapon !== from)]
      .filter((weapon) => sheets.has(weapon) || !changes.has(weapon))
      .slice(0, RECENT)
    this.#store({ recent, updatedAt: Date.now() }, sheets)
  }

  #store(details: Partial<Wishlist>, sheets = this.#state.sheets) {
    this.#unsavedDetails = { ...this.#unsavedDetails, ...details }
    this.#update({ list: { ...this.#state.list, ...details, ...totals(sheets) }, sheets })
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
    const details = this.#unsavedDetails
    if (Object.keys(details).length === 0 || this.#isDeleted) return
    const edits = [...this.#unsaved]
    const { list, sheets } = this.#state
    const weapons = [...new Set(edits.map(({ weapon }) => weapon))]
    try {
      await db.transaction('rw', db.lists, db.sheets, async () => {
        const stored = await db.lists.get(list.id)
        // Another tab may have deleted the wishlist. An edit then brings back all of it.
        if (!stored) {
          await putList({ list, sheets })
          return
        }
        const sums = { weapons: stored.weapons, rolls: stored.rolls }
        for (const weapon of weapons) {
          // Another tab can have changed the same weapon, so the steps go on top of what is there.
          const before = (await db.sheets.get([list.id, weapon]))?.rolls ?? []
          const steps = edits.flatMap((edit) => (edit.weapon === weapon ? edit.steps : []))
          const rolls = applySteps(before, steps)
          if (rolls.length > 0) await db.sheets.put({ list: list.id, weapon, rolls })
          else await db.sheets.delete([list.id, weapon])
          sums.weapons += Math.sign(rolls.length) - Math.sign(before.length)
          sums.rolls += rolls.length - before.length
        }
        await db.lists.put({ ...stored, ...details, ...sums })
      })
    } catch (error) {
      console.error('Could not save', error)
      if (this.#isDeleted) return
      setUnsaved(this, true)
      this.#retry = setTimeout(() => void this.save(), RETRY_MS)
      return
    }
    // The player may have gone on while it was saving.
    this.#unsaved = this.#unsaved.slice(edits.length)
    if (this.#unsavedDetails === details) this.#unsavedDetails = {}
    setUnsaved(this, false)
    const message: SavedMessage = { list: list.id, weapons }
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- not a window
    getChannel().postMessage(message)
  }

  /** Takes over what another tab saved. Changes of this tab that are not saved yet stay. */
  async #reload(weapons: number[]) {
    const { id } = this.#state.list
    const [list, records] = await Promise.all([
      loadList(id),
      db.sheets.bulkGet(weapons.map((weapon): [string, number] => [id, weapon])),
    ])
    if (!list) return
    const sheets = new Map(this.#state.sheets)
    for (const [index, weapon] of weapons.entries()) {
      const steps = this.#unsaved.flatMap((edit) => (edit.weapon === weapon ? edit.steps : []))
      const rolls = applySteps(records[index]?.rolls ?? [], steps)
      if (rolls.length > 0) sheets.set(weapon, rolls)
      else sheets.delete(weapon)
    }
    this.#update({ list: { ...list, ...this.#unsavedDetails, ...totals(sheets) }, sheets })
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

async function loadList(id: string) {
  const list = await db.lists.get(id)
  // Wishlists from before an option existed get its default.
  return list && { ...list, options: { ...DEFAULT_OPTIONS, ...list.options } }
}

async function load(id: string) {
  const [list, records] = await Promise.all([
    loadList(id),
    db.sheets.where('list').equals(id).toArray(),
  ])
  return list && { list, sheets: new Map(records.map(({ weapon, rolls }) => [weapon, rolls])) }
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
  return () =>
    db.transaction('rw', db.lists, db.sheets, async () => {
      // An edit in another tab may have brought it back already, with more in it.
      if (session && !(await db.lists.get(id))) await putList(session.getState())
    })
}

/** Saves all of a wishlist. */
const putList = ({ list, sheets }: Pick<SessionState, 'list' | 'sheets'>) =>
  db.transaction('rw', db.lists, db.sheets, async () => {
    await db.lists.put(list)
    await db.sheets.bulkPut(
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
  await putList({ list, sheets })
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
