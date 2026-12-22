import type { Armory } from '../armory.ts'
import {
  adaptPerks,
  chosenColumns,
  isPart,
  type Perks,
  type RollBody,
  type RollContent,
} from '../roll.ts'

export interface ExportOptions {
  /** Puts "PvE: " in front of the notes. */
  usageInNotes: boolean
  /**
   * Also marks drops that only miss the first (1) or the first two (2) gun parts, such as barrel
   * and magazine.
   */
  partial: 0 | 1 | 2
  /** Adds the rolls of a weapon to its duplicates too. DIM would ignore those drops otherwise. */
  duplicates: boolean
}

export const DEFAULT_OPTIONS: ExportOptions = {
  usageInNotes: true,
  partial: 0,
  duplicates: true,
}

export interface ExportList {
  name: string
  description: string
  options: ExportOptions
  /** Rolls in the order the user arranged them, per weapon. */
  rolls: RollContent[]
}

/** DIM reads one entry per line, turns a written `\n` into a line break and cuts notes at "|". */
const toNotes = (text: string) =>
  text
    .trim()
    .replaceAll(/\r\n?|\n/g, String.raw`\n`)
    .replaceAll('|', '/')

const oneLine = (text: string) => text.replaceAll(/\s+/g, ' ').trim()

function* combinations(columns: number[][]): Generator<number[]> {
  const [first, ...rest] = columns
  if (!first) {
    yield []
    return
  }
  for (const hash of first) for (const others of combinations(rest)) yield [hash, ...others]
}

/** One thing DIM looks for: a roll, or what is left of it for a partial match. */
export interface Entry<T extends RollBody = RollBody> {
  roll: T
  perks: Perks
  /** The gun parts that do not have to fit. */
  skipped: string[]
}

/**
 * What DIM looks for on one weapon. It shows the first entry that matches, so all full rolls come
 * first and partial matches last. That way a partial match never hides a better roll.
 */
export function entriesOf<T extends RollBody>(
  armory: Armory,
  weapon: number,
  rolls: T[],
  { partial }: ExportOptions,
): Entry<T>[] {
  const full = rolls.map((roll) => ({ roll, perks: roll.perks, skipped: [] }))
  return [...full, ...rolls.flatMap((roll) => [...partialEntries(armory, weapon, roll, partial)])]
}

/** The roll without its first one or two gun parts, if that leaves something to match. */
function* partialEntries<T extends RollBody>(
  armory: Armory,
  weapon: number,
  roll: T,
  level: number,
): Generator<Entry<T>> {
  if (roll.verdict === 'trash') return
  const parts = armory.columns(weapon).filter(isPart).slice(0, level)
  const perks: Perks = { ...roll.perks }
  const skipped: string[] = []
  for (const { socket, label } of parts) {
    if (!perks[socket]?.length) continue
    delete perks[socket]
    skipped.push(label.toLowerCase())
    if (chosenColumns(perks).length === 0) return
    yield { roll, perks: { ...perks }, skipped: [...skipped] }
  }
}

/** The text DIM shows for a match. */
export function notesOf({ roll, skipped }: Entry, { usageInNotes }: ExportOptions) {
  const usage = usageInNotes ? roll.usage.trim() : ''
  const prefix = skipped.length > 0 ? `Partial match, other ${skipped.join(' and ')}` : ''
  const notes = [prefix, roll.notes.trim()].filter(Boolean).join('\n')
  return usage && notes ? `${usage}: ${notes}` : usage || notes
}

/**
 * The rolls a weapon gets from its duplicates, after the ones it has itself. A roll that needs
 * a perk this weapon does not have is left out, because without it far too much would match.
 */
export function rollsFromDuplicates<T extends RollBody>(
  armory: Armory,
  own: ReadonlyMap<number, T[]>,
  weapon: number,
): T[] {
  return armory.duplicatesOf(weapon).flatMap(({ hash }) =>
    (own.get(hash) ?? []).flatMap((roll) => {
      const { perks, lost } = adaptPerks(armory, roll.perks, weapon)
      return lost.length > 0 ? [] : [{ ...roll, perks }]
    }),
  )
}

/** Adds the rolls of each weapon to its duplicates. */
function shareWithDuplicates(armory: Armory, own: Map<number, RollBody[]>) {
  const duplicates = [...own.keys()].flatMap((weapon) => armory.duplicatesOf(weapon))
  const weapons = new Set([...own.keys(), ...duplicates.map(({ hash }) => hash)])
  const all = new Map<number, RollBody[]>()
  for (const weapon of weapons) {
    const rolls = [...(own.get(weapon) ?? []), ...rollsFromDuplicates(armory, own, weapon)]
    if (rolls.length > 0) all.set(weapon, rolls)
  }
  return all
}

/** Writes a wish list for DIM. */
export function serializeWishlist(armory: Armory, list: ExportList) {
  const out = [`title:${oneLine(list.name)}`]
  if (list.description.trim()) out.push(`description:${oneLine(list.description)}`)

  // DIM ignores a repeated combination, even if the first was good and the second trash.
  const seen = new Set<string>()
  let lines = 0
  const write = (weapon: number, entry: Entry) => {
    const { roll, perks } = entry
    const notes = toNotes(notesOf(entry, list.options))
    const item = roll.verdict === 'trash' ? -weapon : weapon
    const block: string[] = []
    for (const combination of combinations(chosenColumns(perks).map(([, hashes]) => hashes))) {
      const unique = [...new Set(combination)]
      const key = `${weapon};${unique.toSorted((a, b) => a - b).join()}`
      if (seen.has(key)) continue
      seen.add(key)
      block.push(`dimwishlist:item=${item}${unique.length > 0 ? `&perks=${unique.join()}` : ''}`)
    }
    if (block.length === 0) return
    lines += block.length
    // A comment ends the notes of the block before it.
    out.push('', `// ${armory.weapon(weapon)?.name ?? `Weapon ${weapon}`}`)
    if (notes) out.push(`//notes:${notes}`)
    for (const line of block) out.push(line)
  }

  const own: Map<number, RollBody[]> = Map.groupBy(list.rolls, (roll) => roll.weapon)
  const all = list.options.duplicates ? shareWithDuplicates(armory, own) : own
  for (const [weapon, rolls] of all)
    for (const entry of entriesOf(armory, weapon, rolls, list.options)) write(weapon, entry)
  return { text: `${out.join('\n')}\n`, lines, duplicates: all.size - own.size }
}
