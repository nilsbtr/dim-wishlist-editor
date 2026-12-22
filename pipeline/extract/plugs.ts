import type { Enhancement, Plug, StatRow, StatScale } from '../../src/domain/dataset.ts'
import { type Item, type Manifest, nameOf, type StatGroup } from '../manifest.ts'
import { championOf } from './weapons.ts'

/** The enhanced Envious Arsenal is flagged as conditional, but its text names no condition. */
const ALWAYS_ACTIVE = new Set([2817499044])

export function statRows(item: Item, known: Set<number>): StatRow[] {
  // Repeated rows for one stat add up, so they are kept as they are.
  return (item.investmentStats ?? [])
    .filter((row) => row.value !== 0 && known.has(row.statTypeHash))
    .map((row) =>
      row.isConditionallyActive && !ALWAYS_ACTIVE.has(item.hash)
        ? [row.statTypeHash, row.value, 1]
        : [row.statTypeHash, row.value],
    )
}

export const statScales = (group: StatGroup): StatScale[] =>
  group.scaledStats.map((scale) => ({
    hash: scale.statHash,
    max: scale.maximumValue,
    numeric: scale.displayAsNumeric,
    points: scale.displayInterpolation.map((point) => [point.value, point.weight]),
  }))

/** Stands for the symbol of an element. Where a name follows, that says it already. */
const ELEMENT_SYMBOL = /\[(Arc|Solar|Void|Stasis|Strand)\]( ?[A-Z])?/g

function descriptionOf(m: Manifest, plug: Item) {
  // Catalysts are named after their weapon. What they do is written on the perk they grant.
  const effects = (plug.perks ?? [])
    .map((row) => m.SandboxPerk[row.perkHash]?.displayProperties)
    .filter((effect) => effect?.name && effect.description)
  const text = plug.displayProperties.description || effects[0]?.description
  return text?.replace(ELEMENT_SYMBOL, (_, element: string, next?: string) =>
    next ? next.trim() : element,
  )
}

function describeEnhanced(
  m: Manifest,
  plug: Item,
  hash: number,
  knownStats: Set<number>,
): Enhancement {
  const enhanced = m.InventoryItem[hash]!
  const description = descriptionOf(m, enhanced)
  const stats = statRows(enhanced, knownStats)
  const isSame = JSON.stringify(stats) === JSON.stringify(statRows(plug, knownStats))
  return {
    hash,
    ...(description && description !== descriptionOf(m, plug) && { description }),
    ...(!isSame && { stats }),
  }
}

export function describePlug(
  m: Manifest,
  plug: Item,
  enhanced: number | undefined,
  knownStats: Set<number>,
): Plug {
  const description = descriptionOf(m, plug)
  const stats = statRows(plug, knownStats)
  const champion = championOf(m, plug)
  return {
    name: nameOf(plug),
    ...(description && { description }),
    ...(plug.displayProperties.icon && { icon: plug.displayProperties.icon }),
    ...(stats.length > 0 && { stats }),
    ...(enhanced !== undefined && { enhanced: describeEnhanced(m, plug, enhanced, knownStats) }),
    ...(champion && { champion }),
  }
}
