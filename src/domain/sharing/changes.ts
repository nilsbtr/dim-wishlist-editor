import type { Perks, Roll, Verdict } from '../roll.ts'

/**
 * One small change to the rolls of a weapon. It names a roll by its id and never by its place, so
 * it still means the same after somebody else has changed the list.
 */
export type RollStep =
  /** `after` is the roll in front of it, or `null` for the first place. */
  | { do: 'add'; roll: Roll; after: string | null }
  | { do: 'move'; id: string; after: string | null }
  | ({ do: 'set'; id: string } & RollFields)
  | { do: 'remove'; id: string }

/** What a step sets. Perks go by column, and an empty column means that any perk is fine. */
export interface RollFields {
  verdict?: Verdict
  usage?: string
  notes?: string
  perks?: Perks
}

const TEXTS = ['verdict', 'usage', 'notes'] as const

const isSame = (one: readonly unknown[], other: readonly unknown[]) =>
  one.length === other.length && one.every((item, index) => item === other[index])

/** The columns that are different, with their new perks. */
function diffPerks(before: Perks, after: Perks) {
  const changed: Perks = {}
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const socket = Number(key)
    const perks = after[socket] ?? []
    if (!isSame(before[socket] ?? [], perks)) changed[socket] = perks
  }
  return Object.keys(changed).length > 0 ? changed : undefined
}

function diffRoll(before: Roll, after: Roll): RollStep | undefined {
  const fields: RollFields = {}
  for (const field of TEXTS)
    if (before[field] !== after[field]) Object.assign(fields, { [field]: after[field] })
  const perks = diffPerks(before.perks, after.perks)
  if (perks) fields.perks = perks
  return Object.keys(fields).length > 0 ? { do: 'set', id: after.id, ...fields } : undefined
}

/** The most items that can stay where they are, because they already are in the right order. */
function longestRun(places: number[]) {
  /** For each length the item that ends the run with the lowest place, and who comes before it. */
  const ends: number[] = []
  const previous: (number | undefined)[] = []
  for (const [index, place] of places.entries()) {
    let length = ends.findIndex((end) => places[end]! >= place)
    if (length < 0) length = ends.length
    previous[index] = ends[length - 1]
    ends[length] = index
  }
  const run = new Set<number>()
  for (let index = ends.at(-1); index !== undefined; index = previous[index]) run.add(index)
  return run
}

/** The steps that turn one state of a weapon's rolls into another, as few as possible. */
export function diffRolls(before: readonly Roll[], after: readonly Roll[]): RollStep[] {
  if (before === after) return []
  const old = new Map(before.map((roll, place) => [roll.id, { roll, place }]))
  const ids = new Set(after.map(({ id }) => id))
  const kept = after.filter(({ id }) => old.has(id))
  const run = longestRun(kept.map(({ id }) => old.get(id)!.place))
  const staying = new Set([...run].map((index) => kept[index]!.id))

  const steps: RollStep[] = before
    .filter(({ id }) => !ids.has(id))
    .map(({ id }) => ({ do: 'remove', id }))
  for (const [index, roll] of after.entries()) {
    const known = old.get(roll.id)
    const previous = after[index - 1]?.id ?? null
    if (!known) steps.push({ do: 'add', roll, after: previous })
    else {
      if (!staying.has(roll.id)) steps.push({ do: 'move', id: roll.id, after: previous })
      const change = known.roll === roll ? undefined : diffRoll(known.roll, roll)
      if (change) steps.push(change)
    }
  }
  return steps
}

/** Puts a roll behind another one, or at the end if that one is gone. */
function insert(rolls: Roll[], roll: Roll, after: string | null) {
  const place = after === null ? -1 : rolls.findIndex(({ id }) => id === after)
  rolls.splice(after !== null && place < 0 ? rolls.length : place + 1, 0, roll)
}

function setFields(roll: Roll, { perks, ...texts }: RollFields): Roll {
  const next = { ...roll, ...texts }
  if (!perks) return next
  const columns = Object.entries({ ...roll.perks, ...perks })
  return { ...next, perks: Object.fromEntries(columns.filter(([, hashes]) => hashes.length > 0)) }
}

/**
 * Runs steps on whatever the rolls are by now. A step whose roll is gone, or that changes nothing,
 * is left out. Returns the same array if all of them are.
 */
export function applySteps(rolls: Roll[], steps: readonly RollStep[]): Roll[] {
  const next = [...rolls]
  let hasChanged = false
  for (const step of steps) {
    const id = step.do === 'add' ? step.roll.id : step.id
    const place = next.findIndex((roll) => roll.id === id)
    const roll = next[place]
    if (step.do === 'add') {
      if (roll) continue
      insert(next, step.roll, step.after)
    } else if (!roll) continue
    else if (step.do === 'remove') next.splice(place, 1)
    else if (step.do === 'move') {
      const isThere = (next[place - 1]?.id ?? null) === step.after
      if (isThere || (step.after !== null && !next.some((other) => other.id === step.after)))
        continue
      next.splice(place, 1)
      insert(next, roll, step.after)
    } else {
      const { do: _, id: __, ...fields } = step
      const changed = setFields(roll, fields)
      if (!diffRoll(roll, changed)) continue
      next[place] = changed
    }
    hasChanged = true
  }
  return hasChanged ? next : rolls
}

/**
 * Takes back what turned `before` into `after`, on whatever the rolls are by now. What somebody
 * else has set since then is theirs and stays.
 */
export function revertRolls(now: Roll[], before: readonly Roll[], after: readonly Roll[]): Roll[] {
  const current = new Map(now.map((roll) => [roll.id, roll]))
  const own = new Map(after.map((roll) => [roll.id, roll]))
  const steps = diffRolls(after, before).flatMap((step): RollStep[] => {
    if (step.do === 'add' || step.do === 'move') return [step]
    const [mine, theirs] = [own.get(step.id), current.get(step.id)]
    if (!mine || !theirs) return []
    // Without the roll, what somebody else has put into it would be gone too.
    if (step.do === 'remove') return diffRoll(mine, theirs) ? [] : [step]
    const { verdict, usage, notes, perks } = step
    const columns = Object.entries(perks ?? {}).filter(([socket]) =>
      isSame(mine.perks[Number(socket)] ?? [], theirs.perks[Number(socket)] ?? []),
    )
    return [
      {
        do: 'set',
        id: step.id,
        ...(verdict !== undefined && mine.verdict === theirs.verdict && { verdict }),
        ...(usage !== undefined && mine.usage === theirs.usage && { usage }),
        ...(notes !== undefined && mine.notes === theirs.notes && { notes }),
        ...(columns.length > 0 && { perks: Object.fromEntries(columns) }),
      },
    ]
  })
  return applySteps(now, steps)
}
