import type { Upgrade } from '../../src/domain/dataset.ts'
import { categoryOf, type Item, type Manifest, nameOf, type PlugRow, tierOf } from '../manifest.ts'
import { ENHANCED } from '../overrides.ts'
import type { Problems } from '../problems.ts'

const BASIC = 2
const COMMON = 3

/**
 * Pairs each perk with its enhanced version, keyed by the base hash.
 *
 * Names alone are not enough: different plug families reuse them. A pair must therefore also sit
 * in the same pool on some weapon and share its category.
 */
export function pairEnhanced(m: Manifest, weapons: Item[], problems: Problems) {
  const candidates = new Map<number, Set<number>>()

  const learn = (rows: PlugRow[]) => {
    const plugs = [...new Set(rows.map((row) => m.InventoryItem[row.plugItemHash]))].filter(
      (plug): plug is Item => plug !== undefined && nameOf(plug) !== '',
    )
    const basics = plugs.filter((plug) => tierOf(plug) === BASIC)
    for (const enhanced of plugs.filter((plug) => tierOf(plug) === COMMON)) {
      for (const base of basics) {
        const sameName =
          nameOf(base) === nameOf(enhanced) || `${nameOf(base)} Enhanced` === nameOf(enhanced)
        if (!sameName || categoryOf(base) !== categoryOf(enhanced)) continue
        const found = candidates.get(base.hash) ?? new Set<number>()
        candidates.set(base.hash, found.add(enhanced.hash))
      }
    }
  }
  for (const set of Object.values(m.PlugSet)) learn(set!.reusablePlugItems)
  for (const weapon of weapons)
    for (const socket of weapon.sockets!.socketEntries) learn(socket.reusablePlugItems)

  const pairs = new Map(
    Object.entries(ENHANCED).map(([base, enhanced]) => [Number(base), enhanced]),
  )
  for (const [base, enhanced] of candidates) {
    if (pairs.has(base)) continue
    if (enhanced.size === 1) pairs.set(base, [...enhanced][0]!)
    else
      problems.add(
        `${nameOf(m.InventoryItem[base])} (${base}) has several enhanced versions: ${[...enhanced].join(', ')}. Add the right one to ENHANCED in overrides.ts.`,
      )
  }

  const bases = new Map<number, number>()
  for (const [base, enhanced] of pairs) {
    if (bases.has(enhanced)) problems.add(`Two perks share the enhanced version ${enhanced}`)
    bases.set(enhanced, base)
  }
  return {
    /** base hash -> enhanced hash */
    pairs,
    /** Maps an enhanced hash to its base, and leaves every other hash alone. */
    baseOf: (hash: number) => bases.get(hash) ?? hash,
  }
}
export type Enhanced = ReturnType<typeof pairEnhanced>

/** Every kind of plug that fits into some socket of a weapon. */
const kindsIn = (m: Manifest, weapon: Item) =>
  new Set(
    weapon
      .sockets!.socketEntries.flatMap((socket) => m.SocketType[socket.socketTypeHash] ?? [])
      .flatMap((type) => type.plugWhitelist.map((row) => row.categoryIdentifier)),
  )

/**
 * How a weapon's perks get enhanced, if at all. The game says so on the upgrades themselves:
 * gear tier 2 enhances traits, tier 4 the parts and tier 5 the origin trait.
 *
 * Enhanced perks in the pools prove nothing. Marsilion-C lists them, but Bungie said in update
 * 7.1.0 that it can neither be shaped nor enhanced, and it has no socket for it.
 */
export function upgradeOf(
  m: Manifest,
  weapon: Item,
  recipe: Item | undefined,
): Upgrade | undefined {
  const kinds = kindsIn(m, weapon)
  if (kinds.has('weapon_tiering.plugs.mods.enhancers')) return 'tier'
  if (kinds.has('crafting.plugs.weapons.mods.enhancers')) return 'enhance'
  return recipe && 'shape'
}

/**
 * Whether copies can reach gear tier 5, the only one that takes combat flairs. Since update 9.7.0
 * this includes shaped weapons and raid Adepts, which are raised to it instead of dropping with it.
 */
export const hasTiers = (m: Manifest, weapon: Item) =>
  kindsIn(m, weapon).has('weapon_tiering_kill_vfx')

interface EnhancedPlace {
  /** Plug category, such as `barrels`. */
  kind: string
  /** The enhanced version is in the pool. Shared pools have it for weapons that never get it. */
  isListed: boolean
  isInRecipe: boolean
}

/** Whether a copy of a weapon can really have the enhanced version of a perk. */
export function canEnhance(
  upgrade: Upgrade | undefined,
  { kind, isListed, isInRecipe }: EnhancedPlace,
) {
  if (upgrade === 'tier') return isListed
  // Enhancing a copy only changes its traits. Everything else has to be shaped.
  if (upgrade === 'enhance' && kind === 'frames') return isListed
  return upgrade !== undefined && isInRecipe
}
