import type { WeaponHit } from '../../domain/search.ts'
import type { Sheets } from '../../storage/session.ts'

type Value = string | number

/** The game's own order. Values that are missing here follow in alphabetical order. */
const ORDER: Value[] =
  'Kinetic Energy Power Arc Solar Void Stasis Strand Primary Special Heavy Exotic Legendary Rare Uncommon Common craftable enhanceable tiered adept holofoil'.split(
    ' ',
  )
const rank = (value: Value | undefined) => {
  const index = value === undefined ? -1 : ORDER.indexOf(value)
  return index === -1 ? ORDER.length : index
}

export const compareValues = (a: Value | undefined, b: Value | undefined) =>
  typeof a === 'number' && typeof b === 'number'
    ? b - a
    : rank(a) - rank(b) || String(a).localeCompare(String(b), 'en')

export const SORT_KEYS = [
  'name',
  'rarity',
  'element',
  'ammo',
  'slot',
  'frame',
  'release',
  'rolls',
] as const
export type SortKey = (typeof SORT_KEYS)[number]
/** The table of a wishlist has fewer columns. */
export const OWN_SORT_KEYS: SortKey[] = ['name', 'element', 'ammo', 'rolls']

/** Sorts by one column. Weapons with the same value stay in the order they came in. */
export function sortHits(hits: WeaponHit[], key: SortKey, reversed: boolean, sheets: Sheets) {
  const valueOf = ({ weapon }: WeaponHit) =>
    key === 'rolls' ? (sheets.get(weapon.hash)?.length ?? 0) : weapon[key]
  const direction = reversed ? -1 : 1
  return hits.toSorted((a, b) => direction * compareValues(valueOf(a), valueOf(b)))
}
