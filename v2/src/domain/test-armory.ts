import catalog from '../../data/catalog.json' with { type: 'json' }
import rolls from '../../data/rolls.json' with { type: 'json' }
import { Armory } from './armory.ts'
import type { Catalog, RollData } from './dataset.ts'

/** The real dataset, for tests. */
export const armory = new Armory(catalog as unknown as Catalog, rolls as unknown as RollData)

/** Finds a weapon's perk by column label and name. */
export function perk(weapon: number, label: string, name: string) {
  const column = armory.columns(weapon).find((entry) => entry.label === label)
  const option = column?.options.find((entry) => entry.name === name)
  if (!column || !option) throw new Error(`${name} is not in ${label}`)
  return { socket: column.socket, option }
}
