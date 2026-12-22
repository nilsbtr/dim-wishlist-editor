/**
 * The slice of Bungie's manifest this pipeline reads. Only fields that are used are typed,
 * and optional means "really missing on some rows".
 */
import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'

export const CACHE = join(import.meta.dirname, '../.cache/manifest')

interface Display {
  name?: string
  description?: string
  icon?: string
  iconHash?: number
}

export interface PlugRow {
  plugItemHash: number
  currentlyCanRoll?: boolean
}

export interface Socket {
  socketTypeHash: number
  singleInitialItemHash: number
  reusablePlugItems: PlugRow[]
  reusablePlugSetHash?: number
  randomizedPlugSetHash?: number
}

export interface InvestmentStat {
  statTypeHash: number
  value: number
  isConditionallyActive: boolean
}

export interface Item {
  hash: number
  displayProperties: Display
  itemType: number
  itemTypeDisplayName?: string
  itemCategoryHashes?: number[]
  iconWatermark?: string
  screenshot?: string
  equippable: boolean
  redacted?: boolean
  blacklisted?: boolean
  isAdept?: boolean
  isHolofoil?: boolean
  collectibleHash?: number
  displaySource?: string
  defaultDamageTypeHash?: number
  breakerTypeHash?: number
  traitIds?: string[]
  perks?: { perkHash: number }[]
  investmentStats?: InvestmentStat[]
  inventory?: { tierType: number; tierTypeName: string }
  equippingBlock?: { equipmentSlotTypeHash: number; ammoType: number }
  stats?: { statGroupHash?: number; stats: Record<string, { value: number }> }
  sockets?: {
    socketEntries: Socket[]
    socketCategories: { socketCategoryHash: number; socketIndexes: number[] }[]
  }
  plug?: { plugCategoryIdentifier: string; isDummyPlug?: boolean }
  crafting?: { outputItemHash: number; requiredSocketTypeHashes: number[] }
}

export interface StatGroup {
  scaledStats: {
    statHash: number
    maximumValue: number
    displayAsNumeric: boolean
    displayInterpolation: { value: number; weight: number }[]
  }[]
}

interface Tables {
  InventoryItem: Item
  PlugSet: { reusablePlugItems: PlugRow[] }
  SocketType: {
    plugWhitelist: { categoryIdentifier: string; reinitializationPossiblePlugHashes?: number[] }[]
  }
  Icon: { secondaryBackground?: string }
  Stat: { displayProperties: Display }
  StatGroup: StatGroup
  BreakerType: { displayProperties: Display }
  DamageType: { displayProperties: Display }
  EquipmentSlot: { displayProperties: Display }
  SandboxPerk: { displayProperties: Display }
  Collectible: { sourceString?: string }
  Record: { displayProperties: Display; recordTypeName?: string; redacted?: boolean }
  ItemCategory: { hash: number; displayProperties: Display }
}

export const TABLES = [
  'InventoryItem',
  'PlugSet',
  'SocketType',
  'Icon',
  'Stat',
  'StatGroup',
  'BreakerType',
  'DamageType',
  'EquipmentSlot',
  'SandboxPerk',
  'Collectible',
  'Record',
  'ItemCategory',
] as const satisfies (keyof Tables)[]

export type Manifest = { version: string } & {
  [T in keyof Tables]: Record<string, Tables[T] | undefined>
}

export interface ManifestIndex {
  version: string
  paths: Record<(typeof TABLES)[number], string>
}

/** Bungie puts a content id in every file name, so one name never holds two versions. */
export const cachePath = (path: string) => join(CACHE, basename(path))

export async function loadManifest(): Promise<Manifest> {
  const index = JSON.parse(await readFile(join(CACHE, 'index.json'), 'utf8')) as ManifestIndex
  const entries = await Promise.all(
    TABLES.map(async (table) => [
      table,
      JSON.parse(await readFile(cachePath(index.paths[table]), 'utf8')) as unknown,
    ]),
  )
  return { version: index.version, ...Object.fromEntries(entries) } as Manifest
}

export const nameOf = (row?: { displayProperties: Display }) => row?.displayProperties.name ?? ''
export const categoryOf = (item?: Item) => item?.plug?.plugCategoryIdentifier ?? ''
/** Destiny's rarity ladder: 2 basic, 3 common (also used by enhanced perks), 5 legendary, 6 exotic. */
export const tierOf = (item?: Item) => item?.inventory?.tierType ?? 0
export const EXOTIC = 6
