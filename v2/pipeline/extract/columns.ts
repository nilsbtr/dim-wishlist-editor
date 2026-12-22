import { PERK_STATUSES, type PerkStatus, type PoolRow } from '../../src/domain/dataset.ts'
import type { Evidence } from '../evidence.ts'
import {
  categoryOf,
  type Item,
  type Manifest,
  nameOf,
  type PlugRow,
  type Socket,
} from '../manifest.ts'
import { PLACEHOLDER_PERKS } from '../overrides.ts'
import type { Problems } from '../problems.ts'
import { canEnhance, type Enhanced, upgradeOf } from './enhanced.ts'
import { intrinsicSocketIndex, isExotic } from './weapons.ts'

const PERK_CATEGORY = 4241085061

/** Where the manifest mentions a plug for a socket. One plug can come from several places. */
const RANDOM = 1
const REUSABLE = 2
const INLINE = 4
const INITIAL = 8
const RECIPE = 16
const RETIRED = 32

/** Every kind of plug that can sit in a perk column, with a label for mixed columns. */
const KINDS: Record<string, string> = {
  barrels: 'Barrel',
  scopes: 'Sight',
  magazines: 'Magazine',
  magazines_gl: 'Magazine',
  batteries: 'Battery',
  frames: 'Sword Frame',
  origins: 'Origin Trait',
  tubes: 'Launcher Barrel',
  arrows: 'Arrow',
  bowstrings: 'Bowstring',
  guards: 'Guard',
  blades: 'Blade',
  hafts: 'Haft',
  stocks: 'Stock',
  grips: 'Grip',
  rails: 'Rail',
  bolts: 'Bolt',
  intrinsics: 'Intrinsic',
  'v950.new.sword0.blades': 'Tang',
  'v950.new.sword0.guards': 'Grips',
}
const NOT_PERKS = ['crafting.recipes.empty_socket', 'v400.empty.exotic.masterwork']
/** Part kinds whose pools are shared between weapon types and end in options for other types. */
const SHARED_POOLS = new Set(['barrels', 'magazines', 'magazines_gl'])
/** Bungie announced in 2021 and 2022 that new drops no longer get these. */
const RETIRED_PERKS = new Set(['Drop Mag', 'Concussion Grenades'])

export const plugSet = (m: Manifest, hash?: number): PlugRow[] =>
  m.PlugSet[hash ?? 0]?.reusablePlugItems ?? []

export const allowedKinds = (m: Manifest, socket: Socket) =>
  m.SocketType[socket.socketTypeHash]?.plugWhitelist.map((row) => row.categoryIdentifier) ?? []

export function isRealPlug(plug?: Item): plug is Item {
  return (
    plug !== undefined &&
    nameOf(plug) !== '' &&
    !plug.redacted &&
    !plug.blacklisted &&
    !plug.plug?.isDummyPlug &&
    !PLACEHOLDER_PERKS.has(plug.hash) &&
    !NOT_PERKS.includes(categoryOf(plug)) &&
    !/^Empty .* Socket$/.test(nameOf(plug))
  )
}

function mentions(m: Manifest, socket: Socket, recipeSocket?: Socket) {
  const found = new Map<number, number>()
  const add = (hash: number, flag: number) => {
    if (isRealPlug(m.InventoryItem[hash])) found.set(hash, (found.get(hash) ?? 0) | flag)
  }
  for (const row of plugSet(m, socket.randomizedPlugSetHash))
    add(row.plugItemHash, RANDOM | (row.currentlyCanRoll === false ? RETIRED : 0))
  for (const row of plugSet(m, socket.reusablePlugSetHash)) add(row.plugItemHash, REUSABLE)
  for (const row of socket.reusablePlugItems) add(row.plugItemHash, INLINE)
  add(socket.singleInitialItemHash, INITIAL)
  if (recipeSocket) {
    for (const row of plugSet(m, recipeSocket.reusablePlugSetHash)) add(row.plugItemHash, RECIPE)
    for (const row of plugSet(m, recipeSocket.randomizedPlugSetHash)) add(row.plugItemHash, RECIPE)
    for (const row of recipeSocket.reusablePlugItems) add(row.plugItemHash, RECIPE)
  }
  return found
}

interface Clues {
  kind: string
  name: string
  flags: number
  /** Listed behind the enhanced perks, where shared pools keep parts for other weapon types. */
  appended: boolean
  /** The weapon can be shaped, but not with this perk. */
  missingInRecipe: boolean
  craftableExotic: boolean
  /** Seen on a real copy of exactly this weapon. */
  seen: boolean
}

export function statusOf(clues: Clues): PerkStatus {
  const { kind, name, flags, appended, missingInRecipe, craftableExotic, seen } = clues
  if (kind === 'origins') return 'always'
  if (!(flags & RANDOM)) return flags === RECIPE ? 'craftable' : 'always'
  if (craftableExotic) return 'craftable'

  const retired = RETIRED_PERKS.has(name) || Boolean(flags & RETIRED)
  const foreign = (SHARED_POOLS.has(kind) && appended && !(flags & RECIPE)) || missingInRecipe
  if (!retired && !foreign) return 'random'
  if (seen || kind === 'frames') return 'older'
  return retired && !(appended && SHARED_POOLS.has(kind)) ? 'older' : 'unlikely'
}

function labelOf(plugs: Item[]) {
  const kind = categoryOf(plugs[0])
  const types = new Set(
    plugs.map((plug) => plug.itemTypeDisplayName?.replace(/^Enhanced /, '')).filter(Boolean),
  )
  const [only] = types
  // Some sights are typed as traits.
  const usable = types.size === 1 && (only !== 'Trait' || kind === 'frames')
  return usable ? only! : KINDS[kind]!
}

export interface Column {
  socketIndex: number
  label: string
  pool: PoolRow[]
}

export function readColumns(
  m: Manifest,
  weapon: Item,
  recipe: Item | undefined,
  { pairs, baseOf }: Enhanced,
  evidence: Evidence,
  problems: Problems,
): Column[] {
  const { socketEntries, socketCategories } = weapon.sockets!
  const label = `${nameOf(weapon)} (${weapon.hash})`
  const frameIndex = intrinsicSocketIndex(weapon)
  const perkIndexes =
    socketCategories.find((row) => row.socketCategoryHash === PERK_CATEGORY)?.socketIndexes ?? []
  const seen = evidence.get(weapon.hash)?.perks
  const upgrade = upgradeOf(m, weapon, recipe)
  const columns: Column[] = []

  for (const socketIndex of new Set([frameIndex, ...perkIndexes])) {
    const socket = socketEntries[socketIndex ?? -1]
    if (!socket || socketIndex === undefined) continue
    const allowed = allowedKinds(m, socket)
    if (allowed.some((kind) => kind === 'catalysts' || kind.includes('trackers'))) continue

    // A Legendary's recipe lists upgraded frames. They are levels of one frame, not a choice.
    const isLegendaryFrame = socketIndex === frameIndex && !isExotic(weapon)
    const recipeSocket = isLegendaryFrame ? undefined : recipe?.sockets?.socketEntries[socketIndex]
    const found = mentions(m, socket, recipeSocket)
    if (found.size === 0) continue

    for (const hash of found.keys()) {
      const kind = categoryOf(m.InventoryItem[hash])
      if (KINDS[kind]) continue
      problems.add(`${label} offers ${nameOf(m.InventoryItem[hash])} of the unknown kind "${kind}"`)
      found.delete(hash)
    }

    const order = plugSet(m, socket.randomizedPlugSetHash).map((row) => row.plugItemHash)
    const firstEnhanced = order.findIndex((hash) => baseOf(hash) !== hash)
    const hasRecipe = [...found.values()].some((flags) => flags & RECIPE)
    const bases = [...new Set([...found.keys()].map(baseOf))]
    if (bases.length === 0 || (socketIndex === frameIndex && bases.length === 1)) continue

    const pool = bases.map((hash): PoolRow => {
      const plug = m.InventoryItem[hash]!
      const enhanced = pairs.get(hash)
      const enhancedFlags = found.get(enhanced ?? 0) ?? 0
      const flags = (found.get(hash) ?? 0) | enhancedFlags
      const kind = categoryOf(plug)
      const status = statusOf({
        kind,
        name: nameOf(plug),
        flags,
        appended:
          firstEnhanced >= 0 && order.findIndex((row) => baseOf(row) === hash) > firstEnhanced,
        missingInRecipe: hasRecipe && !(flags & RECIPE),
        craftableExotic: isExotic(weapon) && recipe !== undefined,
        seen: seen?.has(nameOf(plug)) ?? false,
      })
      const row: PoolRow = [hash, PERK_STATUSES.indexOf(status)]
      const place = {
        kind,
        isListed: enhancedFlags > 0,
        isInRecipe: Boolean(enhancedFlags & RECIPE),
      }
      if (canEnhance(upgrade, place)) row.push(1)
      return row
    })
    columns.push({
      socketIndex,
      label: labelOf(bases.map((hash) => m.InventoryItem[hash]!)),
      pool,
    })
  }

  const traits = columns.filter((column) => column.label === 'Trait')
  if (traits.length > 1) traits.forEach((column, i) => (column.label = `Trait ${i + 1}`))
  return columns
}
