import * as z from 'zod'

import { type FilterKey, type WeaponFilters } from '../../domain/search.ts'

const texts = z.array(z.string()).optional().catch(undefined)

/** Everything the editor keeps in the address, so a reload or a shared link shows the same view. */
export const editorSearch = z.object({
  weapon: z.int().optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  /** Only weapons that have rolls. */
  mine: z.literal(true).optional().catch(undefined),
  sort: z.literal('name').optional().catch(undefined),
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

export type EditorSearch = z.infer<typeof editorSearch>

export const FILTER_KEYS = [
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

export const filtersOf = (search: EditorSearch): WeaponFilters =>
  Object.fromEntries(
    FILTER_KEYS.flatMap((key) => (search[key]?.length ? [[key, search[key]]] : [])),
  )
