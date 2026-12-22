import * as z from 'zod'

import type { Armory } from './armory.ts'
import { type ParsedList, parseWishlist } from './dim/parse.ts'
import type { ExportList, ExportOptions } from './dim/serialize.ts'
import { chosenColumns, hasUnmatched, placeGroups, type RollContent } from './roll.ts'

export const DEFAULT_OPTIONS: ExportOptions = {
  usageInNotes: true,
  partial: 0,
  duplicates: true,
}

const hash = z.int().positive()
const text = z.string().default('')

/** This app's own format. Versions 1 and 2 belong to the first editor. */
const backup = z.object({
  version: z.literal(3),
  name: text,
  description: text,
  options: z
    .object({
      usageInNotes: z.boolean(),
      partial: z.union([z.literal(0), z.literal(1), z.literal(2)]),
      duplicates: z.boolean().default(DEFAULT_OPTIONS.duplicates),
    })
    .default(DEFAULT_OPTIONS),
  rolls: z.array(
    z.object({
      weapon: hash,
      verdict: z.enum(['good', 'trash']).default('good'),
      usage: text,
      notes: text,
      perks: z.record(z.string().regex(/^-?\d+$/), z.array(hash)),
    }),
  ),
})

const oldRoll = z.object({
  usage: z.string().nullish(),
  notes: z.string().nullish(),
  /** One list per column, without saying which column. */
  perkHashes: z.array(z.array(hash).nullable()).default([]),
})
const oldBackup = z.object({
  version: z.literal(2),
  name: text,
  description: text,
  weapons: z.record(z.string(), z.array(oldRoll)),
})
const oldRecord = z.object({
  name: text,
  description: text,
  weapons: z.record(z.string(), z.object({ rolls: z.array(oldRoll) })),
})
const oldest = z.object({ version: z.literal(1), wishlist: oldRecord })

export interface ImportedList extends ParsedList {
  options: ExportOptions
}

export function writeBackup({ name, description, options, rolls }: ExportList): string {
  const content = rolls.map(({ weapon, verdict, usage, notes, perks }) => ({
    weapon,
    verdict,
    usage,
    notes,
    perks,
  }))
  return `${JSON.stringify({ version: 3, name, description, options, rolls: content }, null, 1)}\n`
}

const USAGES: Record<string, string> = { pve: 'PvE', pvp: 'PvP' }

/** Reads JSON files from this app and from the first editor, or undefined if it is neither. */
export function readBackup(armory: Armory, json: unknown): ImportedList | undefined {
  const convert = (weapon: string, { usage, notes, perkHashes }: z.infer<typeof oldRoll>) => ({
    weapon: Number(weapon),
    verdict: 'good' as const,
    usage: USAGES[usage ?? ''] ?? usage ?? '',
    notes: notes ?? '',
    groups: perkHashes.flatMap((group) => (group?.length ? [group] : [])),
  })
  const finish = (
    list: { name: string; description: string; options?: ExportOptions },
    rows: (Omit<RollContent, 'perks'> & { groups: number[][] })[],
  ): ImportedList => {
    const known = rows.filter(({ weapon }) => armory.weapon(weapon))
    // Columns are found again by their perks, because Bungie can move them.
    const rolls = known.map(({ groups, ...roll }): RollContent => ({
      ...roll,
      perks: placeGroups(
        armory,
        roll.weapon,
        groups.map((group) => [...new Set(group.map((perk) => armory.baseOf(perk)))]),
      ),
    }))
    return {
      name: list.name,
      description: list.description,
      options: list.options ?? DEFAULT_OPTIONS,
      rolls,
      lines: rows.length,
      skipped: { weapon: rows.length - known.length, wildcard: 0, format: 0 },
      unmatched: rolls.filter((roll) => hasUnmatched(armory, roll)).length,
    }
  }

  const current = backup.safeParse(json)
  if (current.success) {
    const rows = current.data.rolls.map(({ perks, ...roll }) => ({
      ...roll,
      groups: chosenColumns(perks).map(([, group]) => group),
    }))
    return finish(current.data, rows)
  }
  const second = oldBackup.safeParse(json)
  if (second.success) {
    const rows = Object.entries(second.data.weapons).flatMap(([weapon, rolls]) =>
      rolls.map((roll) => convert(weapon, roll)),
    )
    return finish(second.data, rows)
  }
  const first = oldest.safeParse(json)
  const record = first.success ? first : oldRecord.safeParse(json)
  if (!record.success) return undefined
  const data = 'wishlist' in record.data ? record.data.wishlist : record.data
  const rows = Object.entries(data.weapons).flatMap(([weapon, { rolls }]) =>
    rolls.map((roll) => convert(weapon, roll)),
  )
  return finish(data, rows)
}

/** Reads any file the app can import. Returns undefined if there is nothing in it to use. */
export function readWishlistFile(armory: Armory, content: string): ImportedList | undefined {
  if (/^\s*[{[]/.test(content)) {
    try {
      return readBackup(armory, JSON.parse(content))
    } catch {
      return undefined
    }
  }
  const list = parseWishlist(armory, content)
  return list.lines > 0 ? { ...list, options: DEFAULT_OPTIONS } : undefined
}
