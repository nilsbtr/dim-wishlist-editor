import * as z from 'zod'

import { type FilterKey, type WeaponFilters } from '../../domain/search.ts'
import { SORT_KEYS } from './order.ts'

const texts = z.array(z.string()).optional().catch(undefined)
const flag = z.literal(true).optional().catch(undefined)

/** Everything the weapon browser keeps in the address, so a reload or a link shows the same view. */
export const browserSearch = z.object({
  q: z.string().optional().catch(undefined),
  /** Only weapons that have rolls. */
  mine: flag,
  sort: z.enum(SORT_KEYS).optional().catch(undefined),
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
  release: z.array(z.int()).optional().catch(undefined),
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
