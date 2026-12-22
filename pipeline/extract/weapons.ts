import type {
  Ammo,
  CatalogWeapon,
  Champion,
  Element,
  Rarity,
  Slot,
  Upgrade,
  WeaponTag,
} from '../../src/domain/dataset.ts'
import { categoryOf, EXOTIC, type Item, type Manifest, nameOf, tierOf } from '../manifest.ts'
import { CONFLICTING_CHAMPION, SOURCE } from '../overrides.ts'
import type { Problems } from '../problems.ts'
import { hasTiers } from './enhanced.ts'
import type { Origin } from './release.ts'

const WEAPON = 3
const INTRINSIC_CATEGORY = 3956125808
const AMMO: Ammo[] = ['Primary', 'Special', 'Heavy']
const CHAMPION_BY_BREAKER: Record<string, Champion> = {
  'Shield Piercing': 'Barrier',
  Disruption: 'Overload',
  Stagger: 'Unstoppable',
}

/** Every weapon a player can own, including retired ones: old copies stay in the vault. */
export function listWeapons(m: Manifest): Item[] {
  const dummy = Object.values(m.ItemCategory).find((row) => nameOf(row) === 'Dummies')?.hash
  return Object.values(m.InventoryItem).filter(
    (item): item is Item =>
      item?.itemType === WEAPON &&
      item.equippable &&
      !item.redacted &&
      !item.blacklisted &&
      nameOf(item) !== '' &&
      item.sockets !== undefined &&
      !item.itemCategoryHashes?.includes(dummy ?? 0),
  )
}

/** Weapons that can be shaped point to a hidden recipe item with its own pools. */
export function findRecipes(m: Manifest) {
  const recipes = new Map<number, Item>()
  for (const item of Object.values(m.InventoryItem))
    if (item?.crafting) recipes.set(item.crafting.outputItemHash, item)
  return recipes
}

/** Names of all weapons whose pattern can be unlocked. */
export const findPatterns = (m: Manifest) =>
  new Set(
    Object.values(m.Record)
      .filter((record) => record?.recordTypeName === 'Weapon Pattern' && !record.redacted)
      .map(nameOf),
  )

export function intrinsicSocketIndex(weapon: Item) {
  return weapon.sockets!.socketCategories.find(
    (row) => row.socketCategoryHash === INTRINSIC_CATEGORY,
  )?.socketIndexes[0]
}

export function frameOf(m: Manifest, weapon: Item) {
  const socket = weapon.sockets!.socketEntries[intrinsicSocketIndex(weapon) ?? -1]
  return m.InventoryItem[socket?.singleInitialItemHash ?? 0]
}

/** Champion type a perk grants, read from effects named like "[Disruption] Overload". */
export function championOf(m: Manifest, plug?: Item): Champion | undefined {
  for (const { perkHash } of plug?.perks ?? []) {
    const match = /^\[.*?\] (Barrier|Overload|Unstoppable)$/.exec(nameOf(m.SandboxPerk[perkHash]))
    if (match) return match[1] as Champion
  }
  return undefined
}

function championsOf(m: Manifest, weapon: Item, intrinsics: Item[], problems: Problems) {
  if (CONFLICTING_CHAMPION.has(weapon.hash)) return []
  const granted = new Set(
    intrinsics.map((plug) => championOf(m, plug)).filter((x) => x !== undefined),
  )
  const direct = CHAMPION_BY_BREAKER[nameOf(m.BreakerType[weapon.breakerTypeHash ?? 0])]
  if (direct && granted.size > 0 && !granted.has(direct))
    problems.add(
      `${nameOf(weapon)} (${weapon.hash}) is ${direct} by itself but ${[...granted].join(', ')} by its frame`,
    )
  if (direct) granted.add(direct)
  return [...granted].toSorted()
}

export interface WeaponContext {
  origin: Origin
  recipe: Item | undefined
  upgrade: Upgrade | undefined
  patterns: Set<string>
  /** All frames or intrinsics the weapon can have. */
  intrinsics: Item[]
  /** The player picks the element, so the weapon has none of its own. */
  choosesElement: boolean
}

export function describeWeapon(
  m: Manifest,
  weapon: Item,
  { origin, recipe, upgrade, patterns, intrinsics, choosesElement }: WeaponContext,
  watermarkIndex: (path: string) => number,
  problems: Problems,
): CatalogWeapon {
  const { hash } = weapon
  const name = nameOf(weapon)
  const tags: WeaponTag[] = []
  // The recipes of raid Adepts only reshape copies that have been enhanced.
  if (recipe && !weapon.isAdept) {
    if (patterns.has(name)) tags.push('craftable')
    else problems.add(`${name} (${hash}) has a recipe but no pattern`)
  }
  if (upgrade === 'enhance') tags.push('enhanceable')
  if (hasTiers(m, weapon)) tags.push('tiered')
  if (weapon.isAdept) tags.push('adept')
  if (weapon.isHolofoil) tags.push('holofoil')

  const { release, event } = origin
  const champions = championsOf(m, weapon, intrinsics, problems)
  const element = nameOf(m.DamageType[weapon.defaultDamageTypeHash ?? 0]) as Element
  const slot = nameOf(m.EquipmentSlot[weapon.equippingBlock!.equipmentSlotTypeHash])
  const rawSource =
    m.Collectible[weapon.collectibleHash ?? 0]?.sourceString || weapon.displaySource || ''
  // "Random Perks: ..." is a generic hint, not a source.
  const source = SOURCE[hash] ?? (rawSource.startsWith('Random Perks:') ? '' : rawSource)

  return {
    hash,
    name,
    type: weapon.itemTypeDisplayName!,
    rarity: weapon.inventory!.tierTypeName as Rarity,
    ...(choosesElement ? {} : { element }),
    slot: slot.replace(/ Weapons$/, '') as Slot,
    ammo: AMMO[weapon.equippingBlock!.ammoType - 1]!,
    frame: nameOf(frameOf(m, weapon)),
    release,
    ...(event && { event }),
    ...(champions.length > 0 && { champions }),
    ...(tags.length > 0 && { tags }),
    ...(source && { source }),
    icon: weapon.displayProperties.icon!,
    ...(weapon.iconWatermark && { watermark: watermarkIndex(weapon.iconWatermark) }),
  }
}

export const isExotic = (weapon: Item) => tierOf(weapon) === EXOTIC
export const isIntrinsic = (plug: Item) => categoryOf(plug) === 'intrinsics'
