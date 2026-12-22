import type { PerkColumn, PerkOption } from './armory.ts'
import { chosenColumns, type Perks } from './roll.ts'

/**
 * One copy of a weapon: what it has in each column. Usually that is one perk. Where the game gives
 * every copy all of them, such as the refits of some exotics, it is all of them.
 */
export type Drop = ReadonlyMap<number, PerkOption[]>

const pickOne = <T>(items: T[], random: () => number) => items[Math.floor(random() * items.length)]

const isUnlikely = ({ status }: PerkOption) => status === 'unlikely'
const isGiven = ({ status }: PerkOption) => status === 'always'

/**
 * A copy as it could drop. All perks are equally likely here, which the game does not promise. With
 * `perks` it gets one of those wherever they name some.
 */
export function randomDrop(
  columns: PerkColumn[],
  perks: Perks = {},
  random: () => number = Math.random,
): Drop {
  return new Map(
    columns.map(({ socket, options }) => {
      if (options.every(isGiven)) return [socket, options]
      const isWanted = ({ hashes }: PerkOption) =>
        hashes.some((hash) => perks[socket]?.includes(hash))
      const fresh = options.filter(({ status }) => status === 'random' || status === 'always')
      // Some rolls ask for perks that only older or crafted copies have.
      const pools = [
        fresh.filter(isWanted),
        options.filter(isWanted),
        fresh,
        options.filter((option) => !isUnlikely(option)),
        options,
      ]
      return [socket, [pickOne(pools.find((pool) => pool.length > 0) ?? [], random)!]]
    }),
  )
}

const hashesOf = (drop: Drop) =>
  new Set([...drop.values()].flatMap((options) => options.flatMap(({ hashes }) => hashes)))

/** For each column a roll asks for, whether the copy has one of its perks. DIM looks everywhere. */
export function compare(perks: Perks, drop: Drop): Map<number, boolean> {
  const has = hashesOf(drop)
  return new Map(
    chosenColumns(perks).map(([socket, hashes]) => [socket, hashes.some((hash) => has.has(hash))]),
  )
}

const countFits = (columns: Map<number, boolean>) => [...columns.values()].filter(Boolean).length

export interface Judgement<T> {
  /** What DIM shows for the copy: the first that fits. */
  match: T | undefined
  /** Otherwise the one that comes closest. */
  closest: { entry: T; fits: number; of: number } | undefined
}

/** What DIM makes of a copy. The entries have to be in the order in which DIM reads them. */
export function judge<T extends { perks: Perks }>(entries: T[], drop: Drop): Judgement<T> {
  const compared = entries.map((entry) => {
    const columns = compare(entry.perks, drop)
    return { entry, fits: countFits(columns), of: columns.size }
  })
  const match = compared.find(({ fits, of }) => fits === of)?.entry
  const [closest] = match
    ? []
    : compared.toSorted((a, b) => b.fits / b.of - a.fits / a.of || b.fits - a.fits)
  return { match, closest }
}
