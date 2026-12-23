import type { Armory, PerkColumn, PerkOption } from './armory.ts'

export type Verdict = 'good' | 'trash'

/**
 * Chosen perks by socket index. Perks in one socket are alternatives, sockets combine with "and".
 * A missing socket means "any".
 *
 * Negative keys hold perks from imported lists that fit no column of the weapon. They still count
 * as "and", so nothing is lost or silently changed.
 */
export type Perks = Record<number, number[]>

export interface RollBody {
  verdict: Verdict
  /** "PvE", "PvP", a custom word, or empty. */
  usage: string
  notes: string
  perks: Perks
}

export interface RollContent extends RollBody {
  weapon: number
}

/** A roll of a wishlist. Its id stays the same, whatever else changes. */
export interface Roll extends RollBody {
  id: string
}

/** Sockets with a choice, in the order of the weapon's columns, unmatched ones last. */
export const chosenColumns = (perks: Perks): [socket: number, hashes: number[]][] =>
  Object.entries(perks)
    .map(([socket, hashes]): [number, number[]] => [Number(socket), hashes])
    .filter(([, hashes]) => hashes.length > 0)
    .toSorted(([a], [b]) => (a < 0 ? Infinity : a) - (b < 0 ? Infinity : b) || b - a)

export const isChosen = (perks: Perks, socket: number, option: PerkOption) =>
  option.hashes.some((hash) => perks[socket]?.includes(hash))

export function togglePerk(perks: Perks, socket: number, option: PerkOption): Perks {
  const { [socket]: current = [], ...others } = perks
  const rest = current.filter((hash) => !option.hashes.includes(hash))
  const next = rest.length < current.length ? rest : [...current, ...option.hashes]
  return next.length > 0 ? { ...others, [socket]: next } : others
}

/** Takes this perk instead of everything else that is chosen in its column. */
export const onlyPerk = (perks: Perks, socket: number, option: PerkOption): Perks => ({
  ...perks,
  [socket]: [...option.hashes],
})

/**
 * The chosen perks of a column, most wanted first. The order matters for drops that offer several
 * of them: DIM then marks the one that comes first.
 */
export function chosenOptions(column: PerkColumn, perks: Perks): PerkOption[] {
  const hashes = perks[column.socket] ?? []
  const rank = (option: PerkOption) =>
    Math.min(...option.hashes.filter((hash) => hashes.includes(hash)).map((h) => hashes.indexOf(h)))
  return column.options
    .filter((option) => isChosen(perks, column.socket, option))
    .toSorted((a, b) => rank(a) - rank(b))
}

/** Changes the order of preference within one column. */
export function movePerk(perks: Perks, column: PerkColumn, from: number, to: number): Perks {
  const hashes = perks[column.socket] ?? []
  const options = chosenOptions(column, perks)
  const [moved] = options.splice(from, 1)
  if (!moved) return perks
  options.splice(to, 0, moved)
  const known = options.flatMap((option) => option.hashes.filter((hash) => hashes.includes(hash)))
  return { ...perks, [column.socket]: [...new Set([...known, ...hashes])] }
}

/** Every combination of alternatives becomes one line in a DIM wish list. */
export const countLines = (perks: Perks) =>
  chosenColumns(perks).reduce((count, [, hashes]) => count * hashes.length, 1)

/** The columns a player sees as parts of the gun: barrel, magazine, sight and so on. */
export const isPart = (column: PerkColumn) =>
  !/^(Trait|Origin|Intrinsic|Sword Frame|Catalyst)/.test(column.label)

/** What is chosen in one column, most wanted first. */
export interface ColumnPicks {
  column: PerkColumn
  options: PerkOption[]
}

export const picksOf = (columns: PerkColumn[], perks: Perks): ColumnPicks[] =>
  columns
    .map((column) => ({ column, options: chosenOptions(column, perks) }))
    .filter(({ options }) => options.length > 0)

/** The picks that make a roll what it is: its traits, or whatever else it asks for. */
export function mainPicks(picks: ColumnPicks[]) {
  const traits = picks.filter(({ column }) => !isPart(column))
  return traits.length > 0 ? traits : picks
}

/** "Explosive Payload + Firefly" */
export const titleOf = (columns: PerkColumn[], perks: Perks) =>
  mainPicks(picksOf(columns, perks))
    .map(({ options }) => options[0]!.name)
    .join(' + ') || (chosenColumns(perks).length > 0 ? 'Unknown perks' : 'Any copy')

/**
 * For each roll the index of an earlier roll that already matches everything it could match, or
 * -1. DIM uses the first match, so such a roll never shows up.
 */
export function findHidden(rolls: Pick<RollContent, 'perks'>[]): number[] {
  const columns = rolls.map(({ perks }) => new Map(chosenColumns(perks)))
  return columns.map((mine, index) =>
    columns.slice(0, index).findIndex((earlier) =>
      [...earlier].every(([socket, hashes]) => {
        const own = mine.get(socket)
        return own !== undefined && own.every((hash) => hashes.includes(hash))
      }),
    ),
  )
}

/** Whether two rolls ask for exactly the same, in whatever order of preference. */
export const isSameRoll = (one: Pick<RollContent, 'perks'>, other: Pick<RollContent, 'perks'>) =>
  findHidden([one, other])[1] === 0 && findHidden([other, one])[1] === 0

/** Why DIM never shows a roll: an earlier one covers it, or the weapon lacks some of its perks. */
export interface RollProblem {
  coveredBy: number | undefined
  isUnmatched: boolean
}

/** Rolls never change in place, so the answer for a sheet stays right. */
const problems = new WeakMap<object, (RollProblem | undefined)[]>()

/** For each roll of a weapon what keeps it from showing up, if anything does. */
export function findProblems(armory: Armory, weapon: number, rolls: RollBody[]) {
  const known = problems.get(rolls)
  if (known) return known
  const hidden = findHidden(rolls)
  const found = rolls.map(({ perks }, index): RollProblem | undefined => {
    const coveredBy = hidden[index]! >= 0 ? hidden[index] : undefined
    const isUnmatched = hasUnmatched(armory, { weapon, perks })
    return coveredBy === undefined && !isUnmatched ? undefined : { coveredBy, isUnmatched }
  })
  problems.set(rolls, found)
  return found
}

/** "Osmosis, Firefly or Frenzy" */
export function joinNames(all: string[]) {
  const names = [...new Set(all)]
  return names.length > 2
    ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
    : names.join(' or ')
}

/** The roll as a sentence, for newcomers and screen readers. */
export function describeRoll(armory: Armory, weapon: number, perks: Perks): string {
  const parts = chosenColumns(perks).map(([, hashes]) =>
    joinNames(hashes.map((hash) => armory.plug(hash)?.name ?? `Unknown perk ${hash}`)),
  )
  if (parts.length === 0) return `Any ${armory.weapon(weapon)?.name ?? 'copy'}`
  return parts.join(', and ')
}

/**
 * Finds the columns for groups of perks that belong together, such as one line of a wish list.
 * A perk can exist in two columns, so this looks for the assignment that places the most groups.
 * Groups without a column get negative sockets.
 */
export function assignSockets(armory: Armory, weapon: number, groups: number[][]): number[] {
  const columns = armory.columns(weapon)
  const candidates = groups.map((group) =>
    columns
      .map(({ socket, options }) => ({
        socket,
        fitting: group.filter((perk) => options.some(({ hashes }) => hashes.includes(perk))).length,
      }))
      .filter(({ fitting }) => fitting > 0)
      .toSorted((a, b) => b.fitting - a.fitting)
      .map(({ socket }) => socket),
  )
  let best: (number | undefined)[] = []
  let bestCount = -1
  const attempt = (index: number, chosen: (number | undefined)[], count: number) => {
    if (bestCount === groups.length || count + groups.length - index <= bestCount) return
    if (index === groups.length) {
      best = [...chosen]
      bestCount = count
      return
    }
    for (const socket of candidates[index]!)
      if (!chosen.includes(socket)) attempt(index + 1, [...chosen, socket], count + 1)
    attempt(index + 1, [...chosen, undefined], count)
  }
  attempt(0, [], 0)

  let unmatched = 0
  return best.map((socket) => socket ?? --unmatched)
}

/** Builds the perks of a roll from groups of alternatives whose columns are not known. */
export function placeGroups(armory: Armory, weapon: number, groups: number[][]): Perks {
  const filled = groups.filter((group) => group.length > 0)
  const sockets = assignSockets(armory, weapon, filled)
  return Object.fromEntries(filled.map((group, index) => [sockets[index]!, group]))
}

/**
 * True if the roll contains perks that this weapon does not have. Nobody can tell for a weapon that
 * only a newer version of the app knows.
 */
export const hasUnmatched = (
  armory: Armory,
  { weapon, perks }: Pick<RollContent, 'weapon' | 'perks'>,
) =>
  armory.weapon(weapon) !== undefined &&
  chosenColumns(perks).some(([socket, hashes]) => {
    const column = armory.columns(weapon).find((entry) => entry.socket === socket)
    return !hashes.every((hash) => column?.options.some((option) => option.hashes.includes(hash)))
  })

/**
 * Moves a roll to another version of the weapon. Only perks that version really has are kept.
 * `lost` names columns where nothing was left; copying those would match far too much.
 */
export function adaptPerks(armory: Armory, perks: Perks, target: number) {
  const columns = armory.columns(target)
  const adapted: Perks = {}
  const lost: string[] = []
  const dropped: string[] = []

  for (const [, hashes] of chosenColumns(perks)) {
    const names = new Set(hashes.map((hash) => armory.plug(hash)?.name))
    const [best] = columns
      .filter(({ socket }) => !adapted[socket])
      .map(({ socket, options }) => ({
        socket,
        options: options.filter(({ name, status }) => names.has(name) && status !== 'unlikely'),
      }))
      .toSorted((a, b) => b.options.length - a.options.length)
    const kept = best?.options ?? []
    const keptNames = new Set(kept.map(({ name }) => name))
    const missing = [...names].flatMap((name) => (name && !keptNames.has(name) ? [name] : []))
    if (best && kept.length > 0) {
      adapted[best.socket] = kept.flatMap((option) => option.hashes)
      dropped.push(...missing)
    } else lost.push(missing.join(' or '))
  }
  return { perks: adapted, dropped, lost }
}
