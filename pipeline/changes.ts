/**
 * Describes in Markdown what changed in the dataset since the last commit.
 * Prints nothing if players would not notice a difference. Usage: node pipeline/changes.ts
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  type Catalog,
  type CatalogWeapon,
  PERK_STATUSES,
  type RollData,
} from '../src/domain/dataset.ts'
import { RELEASES } from '../src/domain/releases.ts'

const ROOT = join(import.meta.dirname, '..')
const parse = (text: string) => JSON.parse(text) as unknown

const read = (name: string) => parse(readFileSync(join(ROOT, 'data', name), 'utf8'))
const committed = (name: string) =>
  parse(
    execFileSync('git', ['show', `HEAD:./data/${name}`], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 1e8,
    }),
  )

export interface Dataset {
  catalog: Catalog
  rolls: RollData
}

const title = (weapon: CatalogWeapon) =>
  `**${weapon.name}** (${RELEASES[weapon.release]?.name ?? weapon.release}, \`${weapon.hash}\`)`

/** Column label and perk name -> status, for one weapon. */
function perksOf({ rolls }: Dataset, hash: number) {
  const perks = new Map<string, string>()
  for (const [, label, pool] of rolls.weapons[hash]?.columns ?? [])
    for (const [plug, status] of rolls.pools[pool]!)
      perks.set(`${label}: ${rolls.plugs[plug]!.name}`, PERK_STATUSES[status]!)
  return perks
}

function list(heading: string, lines: string[]) {
  if (lines.length === 0) return ''
  const shown = lines.slice(0, 100).map((line) => `- ${line}`)
  if (lines.length > shown.length) shown.push(`- and ${lines.length - shown.length} more`)
  return `## ${heading} (${lines.length})\n\n${shown.join('\n')}\n\n`
}

export function describeChanges(before: Dataset, after: Dataset): string {
  const old = new Map(before.catalog.weapons.map((weapon) => [weapon.hash, weapon]))
  const current = new Map(after.catalog.weapons.map((weapon) => [weapon.hash, weapon]))

  const added = after.catalog.weapons.filter((weapon) => !old.has(weapon.hash))
  const removed = before.catalog.weapons.filter((weapon) => !current.has(weapon.hash))
  const pools: string[] = []
  const facts: string[] = []

  for (const weapon of after.catalog.weapons) {
    const previous = old.get(weapon.hash)
    if (!previous) continue

    const [was, is] = [perksOf(before, weapon.hash), perksOf(after, weapon.hash)]
    const notes = [
      ...[...is].filter(([perk]) => !was.has(perk)).map(([perk]) => `added ${perk}`),
      ...[...was].filter(([perk]) => !is.has(perk)).map(([perk]) => `removed ${perk}`),
      ...[...is]
        .filter(([perk, status]) => was.has(perk) && was.get(perk) !== status)
        .map(([perk, status]) => `${perk} is now "${status}" instead of "${was.get(perk)}"`),
    ]
    if (notes.length > 0) pools.push(`${title(weapon)}: ${notes.join('; ')}`)

    // Icons and watermarks move around without meaning anything.
    const fields = (Object.keys({ ...previous, ...weapon }) as (keyof CatalogWeapon)[]).filter(
      (key) =>
        key !== 'icon' &&
        key !== 'watermark' &&
        JSON.stringify(previous[key]) !== JSON.stringify(weapon[key]),
    )
    if (fields.length > 0) facts.push(`${title(weapon)}: ${fields.join(', ')}`)
    if (
      JSON.stringify(before.rolls.weapons[weapon.hash]!.stats) !==
      JSON.stringify(after.rolls.weapons[weapon.hash]!.stats)
    )
      facts.push(`${title(weapon)}: base stats`)
    if (before.rolls.weapons[weapon.hash]!.upgrade !== after.rolls.weapons[weapon.hash]!.upgrade)
      facts.push(`${title(weapon)}: how its perks are enhanced`)
  }

  return (
    list(
      'New weapons',
      added.map((weapon) => `${title(weapon)}, ${weapon.type}`),
    ) +
    list('Removed weapons', removed.map(title)) +
    list('Changed perk pools', pools) +
    list('Changed facts', facts)
  )
}

if (import.meta.main) {
  const after = { catalog: read('catalog.json'), rolls: read('rolls.json') } as Dataset
  const before = { catalog: committed('catalog.json'), rolls: committed('rolls.json') } as Dataset
  const text = describeChanges(before, after)
  if (text) console.log(`Bungie manifest \`${after.catalog.version}\`\n\n${text.trimEnd()}`)
}
