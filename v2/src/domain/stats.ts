import type { RollData, StatRow, StatScale, WeaponRolls } from './dataset.ts'

const MAGAZINE = 3871231066

/** Rounds like the game: exact halves go to the even neighbour, except for magazine size. */
function roundStat(value: number, stat: number) {
  const floor = Math.floor(value)
  if (stat !== MAGAZINE && value - floor === 0.5) return floor % 2 === 0 ? floor : floor + 1
  return Math.round(value)
}

/** Turns the hidden investment value into the number shown in game. */
export function toDisplayed({ hash, max, points }: StatScale, investment: number): number {
  const value = Math.min(investment, max)
  const next = points.findIndex(([at]) => at > value)
  if (next === -1) return points.at(-1)![1]
  if (next === 0) return points[0]![1]
  const [x0, y0] = points[next - 1]!
  const [x1, y1] = points[next]!
  return roundStat(y0 + ((value - x0) / (x1 - x0)) * (y1 - y0), hash)
}

type Totals = Map<number, number>

function addRows(totals: Totals, rows: StatRow[] = []) {
  for (const [stat, value, conditional] of rows)
    if (!conditional) totals.set(stat, (totals.get(stat) ?? 0) + value)
}

const RPM = 4284893193

/** "140" is how players call a hand cannon that fires 140 rounds per minute. */
export function rateOfFire(data: Pick<RollData, 'statGroups' | 'plugs'>, weapon: WeaponRolls) {
  const scale = data.statGroups[weapon.statGroup]?.find(({ hash }) => hash === RPM)
  if (!scale) return undefined
  const totals: Totals = new Map()
  addRows(totals, weapon.stats)
  addRows(totals, data.plugs[weapon.frame]?.stats)
  return toDisplayed(scale, totals.get(RPM) ?? 0)
}

export interface StatPreview {
  hash: number
  name: string
  /** Shown as a plain number instead of a bar. */
  numeric: boolean
  /** Weapon and frame without any perk. */
  base: number
  /** Lowest and highest value over all chosen alternatives. Equal if there is only one. */
  low: number
  high: number
  /** A chosen perk also changes this stat under some condition, which is not included. */
  conditional: boolean
}

export interface StatChange {
  name: string
  by: number
}

/** What one perk changes about the shown numbers, next to the other chosen perks. */
export function changesBy(before: StatPreview[], after: StatPreview[]): StatChange[] {
  const old = new Map(before.map(({ hash, low }) => [hash, low]))
  return after
    .map(({ hash, name, low }) => ({ name, by: low - old.get(hash)! }))
    .filter(({ by }) => by !== 0)
}

/**
 * Previews a weapon's stats with some perks chosen.
 *
 * Perks in different columns add up, perks in the same column are alternatives. Everything is
 * added in investment points first and converted once at the end, because the conversion is not
 * linear. Masterwork and tier bonuses are not included.
 *
 * `isEnhanced` says which perks count with their enhanced version.
 */
export function previewStats(
  data: Pick<RollData, 'stats' | 'statGroups' | 'plugs'>,
  weapon: WeaponRolls,
  chosen: Iterable<Iterable<number>> = [],
  isEnhanced: (hash: number) => boolean = () => false,
): StatPreview[] {
  const base: Totals = new Map()
  addRows(base, weapon.stats)
  addRows(base, data.plugs[weapon.frame]?.stats)

  const low: Totals = new Map(base)
  const high: Totals = new Map(base)
  const conditional = new Set<number>()
  for (const column of chosen) {
    const options = [...column].map((hash) => {
      const totals: Totals = new Map()
      const plug = data.plugs[hash]
      const rows = (isEnhanced(hash) ? plug?.enhanced?.stats : undefined) ?? plug?.stats ?? []
      addRows(totals, rows)
      for (const [stat, , isConditional] of rows) if (isConditional) conditional.add(stat)
      return totals
    })
    for (const stat of new Set(options.flatMap((totals) => [...totals.keys()]))) {
      const values = options.map((totals) => totals.get(stat) ?? 0)
      low.set(stat, (low.get(stat) ?? 0) + Math.min(...values))
      high.set(stat, (high.get(stat) ?? 0) + Math.max(...values))
    }
  }

  return (data.statGroups[weapon.statGroup] ?? []).flatMap((scale) => {
    const name = data.stats[scale.hash]
    if (!name) return []
    // For some stats a higher investment shows a lower number, such as charge time.
    const ends = [low, high].map((totals) => toDisplayed(scale, totals.get(scale.hash) ?? 0))
    return {
      hash: scale.hash,
      name,
      numeric: scale.numeric,
      base: toDisplayed(scale, base.get(scale.hash) ?? 0),
      low: Math.min(...ends),
      high: Math.max(...ends),
      conditional: conditional.has(scale.hash),
    }
  })
}
