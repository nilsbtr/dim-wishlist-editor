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
/** `reshapeable` weapons are raid Adepts that can be enhanced but have no pattern to craft. */
export type WeaponTag = 'craftable' | 'reshapeable' | 'adept' | 'holofoil'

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
 * - `older`: confirmed on real copies, but new drops may no longer have it
 * - `unlikely`: listed in a shared pool, never confirmed on this weapon
 */
export const PERK_STATUSES = ['random', 'always', 'craftable', 'older', 'unlikely'] as const
export type PerkStatus = (typeof PERK_STATUSES)[number]

/** `[plug hash, index into PERK_STATUSES, 1 if this weapon also has the enhanced version]` */
export type PoolRow = [hash: number, status: number, enhanceable?: 1]

/** `[stat hash, investment value, 1 if it only applies under some condition]` */
export type StatRow = [hash: number, value: number, conditional?: 1]

export interface Plug {
  name: string
  description?: string
  icon?: string
  stats?: StatRow[]
  /** Hash of the enhanced version. DIM treats both as the same perk. */
  enhanced?: number
  champion?: Champion
}

export interface WeaponRolls {
  /** Plug hash of the frame or exotic intrinsic. */
  frame: number
  /** Plug hashes of an exotic's one catalyst. Catalysts with a choice are a column instead. */
  catalyst?: number[]
  statGroup: number
  stats: StatRow[]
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
  weapons: Record<string, WeaponRolls>
}
