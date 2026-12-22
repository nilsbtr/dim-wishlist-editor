// The small version, because every page loads this file.
import * as z from 'zod/mini'

import { ROLL_KINDS } from '../../domain/roll-filter.ts'
import { type FilterKey, type WeaponFilters } from '../../domain/search.ts'
import { SORT_KEYS } from './order.ts'

/** Values that make no sense are ignored, because anyone can change an address. */
const optional = <T extends z.core.SomeType>(schema: T) => z.catch(z.optional(schema), undefined)
const texts = optional(z.array(z.string()))
const flag = optional(z.literal(true))

/** Everything the weapon browser keeps in the address, so a reload or a link shows the same view. */
export const browserSearch = z.object({
  q: optional(z.string()),
  /** Only weapons that have rolls. */
  mine: flag,
  /** Only weapons with such rolls. Has no effect without `mine`. */
  roll: optional(z.array(z.enum(ROLL_KINDS))),
  /** Only weapons with a roll that has the perks of the search. Has no effect without `mine`. */
  picked: flag,
  sort: optional(z.enum(SORT_KEYS)),
  reversed: flag,
  type: texts,
  element: texts,
  ammo: texts,
  slot: texts,
  rarity: texts,
  champions: texts,
  tags: texts,
  event: texts,
  frame: texts,
  release: optional(z.array(z.int())),
})

export type BrowserSearch = z.infer<typeof browserSearch>

const FILTER_KEYS = [
  'type',
  'element',
  'ammo',
  'slot',
  'rarity',
  'champions',
  'tags',
  'event',
  'frame',
  'release',
] as const satisfies FilterKey[]

export const filtersOf = (search: BrowserSearch): WeaponFilters =>
  Object.fromEntries(
    FILTER_KEYS.flatMap((key) => (search[key]?.length ? [[key, search[key]]] : [])),
  )

/** Filters that are off are left out of the address. */
export const toSearch = (filters: WeaponFilters): Partial<BrowserSearch> =>
  Object.fromEntries(
    FILTER_KEYS.map((key) => [key, filters[key]?.length ? filters[key] : undefined]),
  )
