import type { Masterwork, StatRow, Upgrade } from '../../src/domain/dataset.ts'
import { categoryOf, type Item, type Manifest, tierOf } from '../manifest.ts'
import type { Problems } from '../problems.ts'
import { allowedKinds, plugSet } from './columns.ts'
import { intrinsicSocketIndex } from './weapons.ts'

const LEGENDARY = 5
const STAT_MASTERWORK = /^v[46]00\.plugs\.weapons\.masterworks\.stat\./
/** Weapons from before Forsaken only name theirs in the socket type. */
const FIRST_YEAR = 'v300.plugs.masterworks.generic.weapons.kills'
/** Every upgrade step has a plug of its own. This is what the last one gives. */
const FULL = 10

/**
 * The game adds the gear tier to every stat of a masterwork, but no definition says so. Checked
 * against copies in the game, see `docs/research/masterworks.md`.
 */
const GEAR_TIER = 5
/** The same for Adepts: a fully enhanced one gets this much more than its frame says. */
const ENHANCED_ADEPT = 2

/** What a masterwork or an enhanced frame does. */
interface Effect {
  /** Always, the main stat first. */
  gains: Map<number, number>
  /** Under conditions that only the game knows. */
  others: Map<number, number>
}

function effectOf(plug: Item, without: Item | undefined): Effect {
  const own = new Set((without?.investmentStats ?? []).map((row) => row.statTypeHash))
  const effect: Effect = { gains: new Map(), others: new Map() }
  for (const { statTypeHash, value, isConditionallyActive } of plug.investmentStats ?? []) {
    if (isConditionallyActive) effect.others.set(statTypeHash, value)
    // An enhanced frame repeats what the plain one gives already.
    else if (!own.has(statTypeHash))
      effect.gains.set(statTypeHash, (effect.gains.get(statTypeHash) ?? 0) + value)
  }
  for (const stat of effect.gains.keys()) effect.others.delete(stat)
  return effect
}

const plugsIn = (m: Manifest, socket: NonNullable<Item['sockets']>['socketEntries'][number]) =>
  [
    ...plugSet(m, socket.reusablePlugSetHash).map((row) => row.plugItemHash),
    ...plugSet(m, socket.randomizedPlugSetHash).map((row) => row.plugItemHash),
    ...socket.reusablePlugItems.map((row) => row.plugItemHash),
    socket.singleInitialItemHash,
  ].flatMap((hash) => m.InventoryItem[hash] ?? [])

/** Weapon type -> main stat -> what the enhanced frame with it does. */
export type EnhancedFrames = Map<string, Map<number, Effect>>

/**
 * Shaped and enhanced weapons have no masterwork. An enhanced version of their frame takes its
 * place. Only recipes list those, but they are the same for every weapon of a type.
 */
export function learnFrames(m: Manifest, weapons: Item[], recipes: Map<number, Item>) {
  const frames: EnhancedFrames = new Map()
  for (const weapon of weapons) {
    const index = intrinsicSocketIndex(weapon)
    const socket = recipes.get(weapon.hash)?.sockets?.socketEntries[index ?? -1]
    if (!socket || tierOf(weapon) !== LEGENDARY) continue
    const plain = m.InventoryItem[weapon.sockets!.socketEntries[index!]!.singleInitialItemHash]
    const type = weapon.itemTypeDisplayName!
    const known = frames.get(type) ?? new Map<number, Effect>()
    frames.set(type, known)
    for (const plug of plugsIn(m, socket)) {
      const { gains, others } = effectOf(plug, plain)
      const [main] = gains.keys()
      if (main === undefined || others.size === 0) continue
      const before = known.get(main)
      // Some recipes leave out stats that their weapon does not have.
      known.set(main, { gains, others: new Map([...(before?.others ?? []), ...others]) })
    }
  }
  return frames
}

export interface MasterworkContext {
  recipe: Item | undefined
  upgrade: Upgrade | undefined
  isTiered: boolean
  frames: EnhancedFrames
  /** The stats the weapon shows. */
  stats: number[]
}

/** Every full masterwork a weapon can have, with all it adds. */
export function readMasterworks(
  m: Manifest,
  weapon: Item,
  { recipe, upgrade, isTiered, frames, stats }: MasterworkContext,
  problems: Problems,
): Masterwork[] {
  const label = `${weapon.displayProperties.name} (${weapon.hash})`
  const { isAdept } = weapon
  const rowsOf = (
    { gains, others }: Effect,
    more: number,
    other: (value: number) => number,
  ): StatRow[] =>
    [
      // With charge time as the main stat, enhanced frames lose impact.
      ...[...gains].map(([stat, value]): StatRow => [stat, value > 0 ? value + more : value]),
      ...[...others]
        .map(([stat, value]): StatRow => [stat, other(value)])
        .toSorted(([a], [b]) => stats.indexOf(a) - stats.indexOf(b)),
    ].filter(([stat, value]) => value !== 0 && stats.includes(stat))

  const inFrame = (main: number) => {
    const frame = frames.get(weapon.itemTypeDisplayName!)?.get(main)
    if (!frame) problems.add(`${label} has no enhanced frame with the masterwork ${main}`)
    return frame
  }

  const describe = (main: number, { plain, tiered }: Versions): Masterwork | undefined => {
    if (isTiered && upgrade === 'tier') {
      if (!tiered) problems.add(`${label} has gear tiers but no masterwork ${main} for them`)
      return tiered && { stat: main, stats: rowsOf(tiered, GEAR_TIER, () => GEAR_TIER) }
    }
    const frame = upgrade && inFrame(main)
    if (isTiered)
      return (
        frame && {
          stat: main,
          stats: rowsOf(frame, GEAR_TIER, (value) => GEAR_TIER + (isAdept ? value : 0)),
        }
      )
    return (
      plain && {
        stat: main,
        stats: rowsOf(plain, 0, (value) => (isAdept ? value : 0)),
        ...(frame && {
          enhanced: rowsOf(frame, 0, (value) => value + (isAdept ? ENHANCED_ADEPT : 0)),
        }),
      }
    )
  }

  /** Main stats that can be chosen when shaping the weapon. */
  const shapeable =
    upgrade === 'shape' &&
    new Set(
      plugsIn(m, recipe!.sockets!.socketEntries[intrinsicSocketIndex(weapon)!]!).flatMap(
        (plug) => plug.investmentStats?.[0]?.statTypeHash ?? [],
      ),
    )
  return [...versionsOf(m, weapon)]
    .filter(
      ([main]) =>
        // The shared pool also has those of other weapon types.
        stats.includes(main) &&
        (!IMPACT.has(main) || weapon.itemTypeDisplayName === 'Sword') &&
        (!shapeable || shapeable.has(main)),
    )
    .flatMap(([main, versions]) => describe(main, versions) ?? [])
    .toSorted((a, b) => stats.indexOf(a.stat) - stats.indexOf(b.stat))
}

/** Every weapon shows its impact, but only swords have a masterwork for it. */
const IMPACT = new Set([4043523819])

/** Weapons with gear tiers have their own version of each masterwork. */
interface Versions {
  plain?: Effect
  tiered?: Effect
}

/**
 * Of the plain ones, only one says what Adepts get. Swords have two of those: one repeats a list for
 * guns, and the shorter one has the same stats as the enhanced frame of a sword.
 */
const saysMore = ({ others }: Effect, than: Effect) =>
  others.size > 0 && (than.others.size === 0 || others.size < than.others.size)

function versionsOf(m: Manifest, weapon: Item) {
  const found = new Map<number, Versions>()
  for (const socket of weapon.sockets!.socketEntries) {
    const plugs = allowedKinds(m, socket).some((kind) => STAT_MASTERWORK.test(kind))
      ? plugsIn(m, socket).filter(
          (plug) =>
            STAT_MASTERWORK.test(categoryOf(plug)) && plug.investmentStats?.[0]?.value === FULL,
        )
      : (m.SocketType[socket.socketTypeHash]?.plugWhitelist ?? [])
          .filter((row) => row.categoryIdentifier === FIRST_YEAR)
          .flatMap((row) => row.reinitializationPossiblePlugHashes ?? [])
          .flatMap((hash) => m.InventoryItem[hash] ?? [])
    for (const plug of plugs) {
      const effect = effectOf(plug, undefined)
      const [main] = effect.gains.keys()
      if (main === undefined) continue
      const versions = found.get(main) ?? {}
      found.set(main, versions)
      const { others } = effect
      if (others.size > 0 && [...others.values()].every((value) => value === 0))
        versions.tiered = effect
      else if (!versions.plain || saysMore(effect, versions.plain)) versions.plain = effect
    }
  }
  return found
}
