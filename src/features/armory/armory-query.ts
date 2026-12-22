import { queryOptions } from '@tanstack/react-query'

import catalogUrl from '../../../data/catalog.json?url'
import rollsUrl from '../../../data/rolls.json?url'
import { Armory } from '../../domain/armory.ts'
import type { Catalog, RollData } from '../../domain/dataset.ts'
import { WeaponSearch } from '../../domain/search.ts'

async function load<T>(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The weapon data could not be loaded (${response.status}).`)
  return (await response.json()) as T
}

/** The weapon data ships with the app, so one download lasts until the next deployment. */
export const armoryQuery = queryOptions({
  queryKey: ['armory'],
  queryFn: async () => {
    const [catalog, rolls] = await Promise.all([
      load<Catalog>(catalogUrl),
      load<RollData>(rollsUrl),
    ])
    const armory = new Armory(catalog, rolls)
    return { armory, search: new WeaponSearch(armory) }
  },
})
