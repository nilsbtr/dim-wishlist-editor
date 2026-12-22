/**
 * The two generated files in `v2/data`. `pipeline/build.ts` writes them and the app reads them.
 *
 * `catalog.json` is enough to list, name and filter every weapon.
 * `rolls.json` holds the perks, their pools and the numbers behind the stat preview.
 */

export type Element = 'Kinetic' | 'Arc' | 'Solar' | 'Void' | 'Stasis' | 'Strand'
export type Slot = 'Kinetic' | 'Energy' | 'Power'
export type Ammo = 'Primary' | 'Special' | 'Heavy'
export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Legendary' | 'Exotic'
export type Champion = 'Barrier' | 'Overload' | 'Unstoppable'
/**
 * - `enhanceable`: copies can be enhanced one by one, see `Upgrade`
 * - `tiered`: copies have a gear tier, or can be raised to one after shaping
 */
export type WeaponTag = 'craftable' | 'enhanceable' | 'tiered' | 'adept' | 'holofoil'

export interface CatalogWeapon {
  hash: number
  name: string
  type: string
  rarity: Rarity
  /** Missing on weapons where the player picks the element. */
  element?: Element
  slot: Slot
  ammo: Ammo
  /** Name of the frame, or of the exotic's own intrinsic perk. */
  frame: string
  /** Build number of the update that introduced it. See `releases.ts` for names. */
  release: number
  event?: string
  /** More than one if it depends on the rolled intrinsic. */
  champions?: Champion[]
  tags?: WeaponTag[]
  source?: string
  /** Path on bungie.net. */
  icon: string
  /** Index into `Catalog.watermarks`. */
  watermark?: number
}

export interface Catalog {
  /** Version of Bungie's manifest the files were built from. */
  version: string
  watermarks: string[]
  weapons: CatalogWeapon[]
}

/**
 * How a perk gets onto a weapon.
 * - `random`: drops at random
 * - `always`: every copy has it, or offers it as a choice
 * - `craftable`: chosen when shaping the weapon
 * - `older`: on copies from earlier, but new drops may no longer have it
 * - `unlikely`: the game lists it, but no real copy is known to have it
 */
export const PERK_STATUSES = ['random', 'always', 'craftable', 'older', 'unlikely'] as const
export type PerkStatus = (typeof PERK_STATUSES)[number]

/**
 * How a weapon gets the enhanced versions of its perks.
 * - `tier`: copies of a higher gear tier have them
 * - `shape`: chosen when shaping the weapon, once its level is high enough
 * - `enhance`: the player enhances a copy
 */
export type Upgrade = 'tier' | 'shape' | 'enhance'

/** `[plug hash, index into PERK_STATUSES, 1 if this weapon can have the enhanced version]` */
export type PoolRow = [hash: number, status: number, enhanceable?: 1]

/** `[stat hash, investment value, 1 if it only applies under some condition]` */
export type StatRow = [hash: number, value: number, conditional?: 1]

/** The enhanced version of a perk. What it does not name is the same as on the perk itself. */
export interface Enhancement {
  hash: number
  description?: string
  stats?: StatRow[]
}

export interface Plug {
  name: string
  description?: string
  icon?: string
  stats?: StatRow[]
  /** Not every weapon with the perk can have it, see `PoolRow`. DIM treats both as the same perk. */
  enhanced?: Enhancement
  champion?: Champion
}

/** A full masterwork. On tiered weapons everything counts as on a copy of gear tier 5. */
export interface Masterwork {
  /** Hash of the stat it is named after. */
  stat: number
  /** Everything it adds, including a little to other stats. */
  stats: StatRow[]
  /** The same once the copy is enhanced, if that makes a difference. */
  enhanced?: StatRow[]
}

export interface WeaponRolls {
  /** Plug hash of the frame or exotic intrinsic. */
  frame: number
  /** Plug hashes of an exotic's one catalyst. Catalysts with a choice are a column instead. */
  catalyst?: number[]
  statGroup: number
  stats: StatRow[]
  /** Missing if none of its perks can be enhanced. */
  upgrade?: Upgrade
  /** Index into `RollData.masterworks`. Exotics have their catalyst instead. */
  masterworks?: number
  columns: [socketIndex: number, label: string, pool: number][]
}

export interface StatScale {
  hash: number
  max: number
  /** Shown as a plain number instead of a bar. */
  numeric: boolean
  /** Investment value to displayed value, linear in between. */
  points: [value: number, shown: number][]
}

export interface RollData {
  version: string
  stats: Record<string, string>
  statGroups: Record<string, StatScale[]>
  plugs: Record<string, Plug>
  pools: PoolRow[][]
  /** What a weapon can have as its masterwork, shared by all weapons with the same choices. */
  masterworks: Masterwork[][]
  weapons: Record<string, WeaponRolls>
}
