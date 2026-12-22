import type { RollData, StatRow } from './dataset.ts'

/** Stands for the catalyst of an Exotic, which has one instead of a choice of stats. */
export const CATALYST = 0

export interface MasterworkChoice {
  /** Hash of the stat it is named after, or `CATALYST`. The same for all weapons. */
  key: number
  name: string
  /** The stats it is about. The others only get a little. */
  main: number[]
  /** Everything it adds. */
  stats: StatRow[]
}

/** The full masterworks a weapon can have. Enhancing a copy also makes its masterwork better. */
export function masterworksOf(
  data: RollData,
  weapon: number,
  isEnhanced: boolean,
): MasterworkChoice[] {
  const { catalyst, masterworks, statGroup } = data.weapons[weapon]!
  // The catalyst can be listed twice, before and after it is complete.
  const finished = (catalyst ?? []).flatMap((hash) => data.plugs[hash] ?? [])[0]?.stats
  const shown = data.statGroups[statGroup] ?? []
  // Conditional here only means that the catalyst has to be complete.
  const stats = (finished ?? [])
    .filter(([stat]) => shown.some(({ hash }) => hash === stat))
    .map(([stat, value]): StatRow => [stat, value])
  if (stats.length > 0)
    return [{ key: CATALYST, name: 'Catalyst', main: stats.map(([stat]) => stat), stats }]
  if (masterworks === undefined) return []
  return data.masterworks[masterworks]!.map(({ stat, stats: rows, enhanced }) => ({
    key: stat,
    name: data.stats[stat]!,
    main: [stat],
    stats: (isEnhanced && enhanced) || rows,
  }))
}
