import type { Armory } from '../armory.ts'
import { adaptPerks, chosenColumns, isPart, type Perks, type RollContent } from '../roll.ts'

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

function describe(roll: RollContent, { usageInNotes }: ExportOptions, prefix = '') {
  const usage = usageInNotes ? roll.usage.trim() : ''
  const notes = [prefix, roll.notes.trim()].filter(Boolean).join('\n')
  return toNotes(usage && notes ? `${usage}: ${notes}` : usage || notes)
}

/** The roll without its first one or two gun parts, if that leaves something to match. */
function* partialRolls(armory: Armory, roll: RollContent, level: number) {
  if (roll.verdict === 'trash') return
  const parts = armory.columns(roll.weapon).filter(isPart).slice(0, level)
  const perks: Perks = { ...roll.perks }
  const skipped: string[] = []
  for (const { socket, label } of parts) {
    if (!perks[socket]?.length) continue
    delete perks[socket]
    skipped.push(label.toLowerCase())
    if (chosenColumns(perks).length === 0) return
    yield { perks: { ...perks }, prefix: `Partial match, other ${skipped.join(' and ')}` }
  }
}

/**
 * Adds the rolls of each weapon to its duplicates, after the rolls they have themselves. A roll that
 * needs a perk the duplicate does not have is left out, because without it far too much would match.
 */
function shareWithDuplicates(armory: Armory, own: Map<number, RollContent[]>) {
  const all = new Map(own)
  for (const [weapon, rolls] of own)
    for (const { hash } of armory.duplicatesOf(weapon)) {
      const shared = rolls.flatMap((roll) => {
        const { perks, lost } = adaptPerks(armory, roll.perks, hash)
        return lost.length > 0 ? [] : [{ ...roll, weapon: hash, perks }]
      })
      if (shared.length > 0) all.set(hash, [...(all.get(hash) ?? []), ...shared])
    }
  return all
}

/**
 * Writes a wish list for DIM.
 *
 * DIM shows the first line that matches. Each weapon therefore lists all full rolls in the user's
 * order first and partial matches last, so a partial match never hides a better roll.
 */
export function serializeWishlist(armory: Armory, list: ExportList) {
  const out = [`title:${oneLine(list.name)}`]
  if (list.description.trim()) out.push(`description:${oneLine(list.description)}`)

  // DIM ignores a repeated combination, even if the first was good and the second trash.
  const seen = new Set<string>()
  let lines = 0
  const write = (roll: RollContent, perks: Perks, notes: string) => {
    const item = roll.verdict === 'trash' ? -roll.weapon : roll.weapon
    const block: string[] = []
    for (const combination of combinations(chosenColumns(perks).map(([, hashes]) => hashes))) {
      const unique = [...new Set(combination)]
      const key = `${roll.weapon};${unique.toSorted((a, b) => a - b).join()}`
      if (seen.has(key)) continue
      seen.add(key)
      block.push(`dimwishlist:item=${item}${unique.length > 0 ? `&perks=${unique.join()}` : ''}`)
    }
    if (block.length === 0) return
    lines += block.length
    // A comment ends the notes of the block before it.
    out.push('', `// ${armory.weapon(roll.weapon)?.name ?? `Weapon ${roll.weapon}`}`)
    if (notes) out.push(`//notes:${notes}`)
    for (const line of block) out.push(line)
  }

  const own = Map.groupBy(list.rolls, (roll) => roll.weapon)
  const all = list.options.duplicates ? shareWithDuplicates(armory, own) : own
  for (const rolls of all.values()) {
    for (const roll of rolls) write(roll, roll.perks, describe(roll, list.options))
    for (const roll of rolls)
      for (const { perks, prefix } of partialRolls(armory, roll, list.options.partial))
        write(roll, perks, describe(roll, list.options, prefix))
  }
  return { text: `${out.join('\n')}\n`, lines, duplicates: all.size - own.size }
}
