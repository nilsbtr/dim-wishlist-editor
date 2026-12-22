import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { type Catalog, PERK_STATUSES, type RollData } from '../src/domain/dataset.ts'
import { toDisplayed } from '../src/domain/stats.ts'
import type { Evidence } from './evidence.ts'
import { CACHE, type Manifest } from './manifest.ts'
import { CONFLICTING_CHAMPION, EVENT, FESTIVAL_RELEASE, SEEN, SOURCE } from './overrides.ts'
import type { Problems } from './problems.ts'

/** Weapons with fewer known copies say nothing about rare perks. */
const ENOUGH_COPIES = 100
/** Bungie removes a definition now and then. More than this at once means something broke. */
const MAX_REMOVED = 10
const PARTS = new Set(['Barrel', 'Magazine'])

interface Subject {
  m: Manifest
  evidence: Evidence
  catalog: Catalog
  rolls: RollData
  /** The same build without real-copy evidence, to test the status rules against it. */
  blind: RollData
  previous: Catalog | undefined
}

/** Checks a finished dataset. Everything reported here stops the build. */
export async function validate(subject: Subject, problems: Problems) {
  const { m, catalog, rolls, previous } = subject
  const names = new Map(catalog.weapons.map((weapon) => [weapon.hash, weapon.name]))
  const label = (hash: number | string) => `${names.get(Number(hash))} (${hash})`

  const removed = (previous?.weapons ?? []).filter((weapon) => !names.has(weapon.hash))
  if (removed.length > MAX_REMOVED)
    problems.add(`${removed.length} weapons disappeared, such as ${removed[0]!.name}`)

  for (const hash of [EVENT, FESTIVAL_RELEASE, SEEN, SOURCE].flatMap((table) => Object.keys(table)))
    if (!names.has(Number(hash))) problems.add(`overrides.ts names the unknown weapon ${hash}`)
  for (const hash of CONFLICTING_CHAMPION)
    if (!names.has(hash)) problems.add(`overrides.ts names the unknown weapon ${hash}`)

  // The app builds these addresses itself, so nothing has to be stored per weapon.
  for (const { hash } of catalog.weapons)
    if (m.InventoryItem[hash]?.screenshot !== `/common/destiny2_content/screenshots/${hash}.jpg`)
      problems.add(`${label(hash)} has its artwork at an unusual address`)

  for (const { hash, rarity } of catalog.weapons)
    if (rarity === 'Legendary' && rolls.weapons[hash]!.masterworks === undefined)
      problems.add(`${label(hash)} has no masterwork`)
  for (const { stat, stats, enhanced = stats } of rolls.masterworks.flat())
    if ([stats, enhanced].some(([main]) => main?.[0] !== stat || main[1] <= 0))
      problems.add(`The masterwork for ${rolls.stats[stat]} does not improve that stat`)

  let checkedStats = 0
  for (const [hash, weapon] of Object.entries(rolls.weapons)) {
    for (const plug of [weapon.frame, ...(weapon.catalyst ?? [])])
      if (!rolls.plugs[plug]) problems.add(`${label(hash)} uses the missing plug ${plug}`)

    for (const [, column, pool] of weapon.columns) {
      const hashes = (rolls.pools[pool] ?? []).map(([plug]) => plug)
      if (hashes.length === 0) problems.add(`${label(hash)} has an empty ${column} column`)
      if (new Set(hashes).size < hashes.length)
        problems.add(`${label(hash)} lists a perk twice in ${column}`)
      const missing = hashes.find((plug) => !rolls.plugs[plug])
      if (missing) problems.add(`${label(hash)} uses the missing plug ${missing}`)
      // Twins are fine: the editor shows them as one perk and selects all of their hashes.
      const effects = new Map<string, string>()
      for (const plug of hashes) {
        const name = rolls.plugs[plug]?.name ?? ''
        const effect = JSON.stringify(m.InventoryItem[plug]?.perks?.map((row) => row.perkHash))
        if ((effects.get(name) ?? effect) !== effect)
          problems.add(`${label(hash)} has two different perks called ${name} in ${column}`)
        effects.set(name, effect)
      }
    }

    // Our own arithmetic must give the numbers Bungie precomputed for a weapon without perks.
    const shown = m.InventoryItem[hash]!.stats!.stats
    for (const scale of rolls.statGroups[weapon.statGroup] ?? []) {
      const expected = shown[scale.hash]?.value
      if (expected === undefined || !rolls.stats[scale.hash]) continue
      const investment = weapon.stats
        .filter(([stat, , conditional]) => stat === scale.hash && !conditional)
        .reduce((sum, [, value]) => sum + value, 0)
      const actual = toDisplayed(scale, investment)
      checkedStats++
      if (actual !== expected)
        problems.add(
          `${label(hash)}: ${rolls.stats[scale.hash]} is ${expected} but computes to ${actual}`,
        )
    }
  }

  await compareEnhanced(rolls, problems)
  const evidence = compareEvidence(subject, problems)
  console.log(
    `${catalog.weapons.length} weapons, ${checkedStats} base stats reproduced, ${removed.length} removed\n${evidence}`,
  )
}

/** DIM decides which enhanced perks count as the base perk, so our links must match its table. */
async function compareEnhanced(rolls: RollData, problems: Problems) {
  const text = await readFile(join(CACHE, 'dim-enhanced.json'), 'utf8')
  const dim = JSON.parse(text) as Record<string, number>
  let ahead = 0
  for (const [base, plug] of Object.entries(rolls.plugs)) {
    const enhanced = plug.enhanced?.hash
    if (enhanced === dim[base]) continue
    // DIM updates its table by hand, so brand-new pairs can be missing there for a while.
    if (dim[base] === undefined) ahead++
    else
      problems.add(
        `${plug.name} (${base}): enhanced version is ${enhanced ?? 'missing'}, DIM has ${dim[base]}`,
      )
  }
  if (ahead > 0) console.warn(`${ahead} enhanced perks are not in DIM's table yet`)
}

/**
 * The rule for `unlikely` depends on the order inside Bungie's shared pools. If that order ever
 * changes, perks from real copies suddenly land in the wrong group and this check fails.
 */
function compareEvidence({ evidence, catalog, blind }: Subject, problems: Problems) {
  const groups = { random: { seen: 0, all: 0 }, unlikely: { seen: 0, all: 0 } }
  for (const { hash, rarity } of catalog.weapons) {
    const observed = evidence.get(hash)
    if (!observed || observed.copies < ENOUGH_COPIES || rarity !== 'Legendary') continue
    for (const [, column, pool] of blind.weapons[hash]!.columns) {
      if (!PARTS.has(column)) continue
      const rows = blind.pools[pool]!
      // Some merged columns are missing in the source.
      if (!rows.some(([plug]) => observed.perks.has(blind.plugs[plug]!.name))) continue
      for (const [plug, status] of rows) {
        const group = groups[PERK_STATUSES[status] as keyof typeof groups]
        if (!group) continue
        group.all++
        if (observed.perks.has(blind.plugs[plug]!.name)) group.seen++
      }
    }
  }
  const { random, unlikely } = groups
  if (random.seen / random.all < 0.99)
    problems.add(
      `Only ${random.seen} of ${random.all} random barrels and magazines exist on real copies`,
    )
  if (unlikely.seen / unlikely.all > 0.01)
    problems.add(`${unlikely.seen} of ${unlikely.all} "unlikely" barrels and magazines do exist`)
  return `Seen on real copies: ${random.seen}/${random.all} random parts, ${unlikely.seen}/${unlikely.all} unlikely parts`
}
