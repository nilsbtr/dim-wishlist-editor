import type { Plug, StatRow, StatScale } from '../../src/domain/dataset.ts'
import { type Item, type Manifest, nameOf, type StatGroup } from '../manifest.ts'
import { championOf } from './weapons.ts'

export function statRows(item: Item, known: Set<number>): StatRow[] {
  // Repeated rows for one stat add up, so they are kept as they are.
  return (item.investmentStats ?? [])
    .filter((row) => row.value !== 0 && known.has(row.statTypeHash))
    .map((row) =>
      row.isConditionallyActive ? [row.statTypeHash, row.value, 1] : [row.statTypeHash, row.value],
    )
}

export const statScales = (group: StatGroup): StatScale[] =>
  group.scaledStats.map((scale) => ({
    hash: scale.statHash,
    max: scale.maximumValue,
    numeric: scale.displayAsNumeric,
    points: scale.displayInterpolation.map((point) => [point.value, point.weight]),
  }))

export function describePlug(
  m: Manifest,
  plug: Item,
  enhanced: number | undefined,
  knownStats: Set<number>,
): Plug {
  // Catalysts are named after their weapon. What they do is written on the perk they grant.
  const effects = (plug.perks ?? [])
    .map((row) => m.SandboxPerk[row.perkHash]?.displayProperties)
    .filter((effect) => effect?.name && effect.description)
  const description = plug.displayProperties.description || effects[0]?.description
  const stats = statRows(plug, knownStats)
  const champion = championOf(m, plug)
  return {
    name: nameOf(plug),
    ...(description && { description }),
    ...(plug.displayProperties.icon && { icon: plug.displayProperties.icon }),
    ...(stats.length > 0 && { stats }),
    ...(enhanced !== undefined && { enhanced }),
    ...(champion && { champion }),
  }
}
