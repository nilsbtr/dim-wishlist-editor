/** Turns the cached manifest into the two files the app ships. Usage: node pipeline/build.ts */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

import type { Catalog, Masterwork, PoolRow, RollData } from '../src/domain/dataset.ts'
import { type Evidence, loadEvidence } from './evidence.ts'
import { readColumns } from './extract/columns.ts'
import { type Enhanced, hasTiers, pairEnhanced, upgradeOf } from './extract/enhanced.ts'
import { choosesElement, readCatalyst } from './extract/exotics.ts'
import { learnFrames, readMasterworks } from './extract/masterworks.ts'
import { describePlug, statRows, statScales } from './extract/plugs.ts'
import { originOf } from './extract/release.ts'
import {
  describeWeapon,
  findPatterns,
  findRecipes,
  frameOf,
  listWeapons,
} from './extract/weapons.ts'
import { type Item, loadManifest, type Manifest, nameOf } from './manifest.ts'
import { Problems } from './problems.ts'
import { validate } from './validate.ts'

export const DATA = join(import.meta.dirname, '../data')

/** Gives equal values the same small number. */
function interner<T>() {
  const ids = new Map<string, number>()
  const values: T[] = []
  return {
    values,
    id: (value: T) => {
      const key = JSON.stringify(value)
      let id = ids.get(key)
      if (id === undefined) {
        id = values.push(value) - 1
        ids.set(key, id)
      }
      return id
    },
  }
}

export function buildDataset(m: Manifest, evidence: Evidence, problems: Problems) {
  const items = listWeapons(m).toSorted((a, b) => a.hash - b.hash)
  const recipes = findRecipes(m)
  const patterns = findPatterns(m)
  const enhanced: Enhanced = pairEnhanced(m, items, problems)
  const frames = learnFrames(m, items, recipes)

  const watermarks = interner<string>()
  const pools = interner<PoolRow[]>()
  const masterworks = interner<Masterwork[]>()
  const usedPlugs = new Set<number>()

  const usedGroups = new Set(items.map((weapon) => weapon.stats?.statGroupHash ?? 0))
  const statGroups: RollData['statGroups'] = {}
  for (const hash of [...usedGroups].toSorted((a, b) => a - b)) {
    const group = m.StatGroup[hash]
    if (group) statGroups[hash] = statScales(group)
  }
  const knownStats = new Set(
    Object.values(statGroups).flatMap((scales) => scales.map((scale) => scale.hash)),
  )

  const catalog: Catalog = { version: m.version, watermarks: watermarks.values, weapons: [] }
  const weapons: RollData['weapons'] = {}
  for (const weapon of items) {
    const recipe = recipes.get(weapon.hash)
    const origin = originOf(m, weapon, problems)
    const { release } = origin
    const columns = readColumns(m, weapon, { recipe, release }, enhanced, evidence, problems)
    const upgrade = upgradeOf(m, weapon, recipe)
    const hasEnhanced = columns.some(({ pool }) => pool.some(([, , enhanceable]) => enhanceable))
    const { column, catalyst } = readCatalyst(m, weapon)
    if (column) columns.push(column)

    const frame = frameOf(m, weapon)
    const intrinsicColumn = columns.find((entry) => entry.label === 'Intrinsic')
    const intrinsics = (intrinsicColumn?.pool.map(([hash]) => hash) ?? [frame?.hash ?? 0])
      .map((hash) => m.InventoryItem[hash])
      .filter((plug): plug is Item => plug !== undefined)

    catalog.weapons.push(
      describeWeapon(
        m,
        weapon,
        {
          origin,
          recipe,
          upgrade,
          patterns,
          intrinsics,
          choosesElement: choosesElement(m, weapon),
        },
        watermarks.id,
        problems,
      ),
    )
    const statGroup = weapon.stats?.statGroupHash ?? 0
    const isTiered = hasTiers(m, weapon)
    const shown = (statGroups[statGroup] ?? []).map(({ hash }) => hash)
    const choices = readMasterworks(
      m,
      weapon,
      { recipe, upgrade, isTiered, frames, stats: shown },
      problems,
    )
    weapons[weapon.hash] = {
      frame: frame?.hash ?? 0,
      ...(catalyst && { catalyst }),
      statGroup,
      stats: statRows(weapon, knownStats),
      ...(upgrade && hasEnhanced && { upgrade }),
      ...(choices.length > 0 && { masterworks: masterworks.id(choices) }),
      columns: columns.map((entry) => [entry.socketIndex, entry.label, pools.id(entry.pool)]),
    }
    if (frame) usedPlugs.add(frame.hash)
    for (const hash of catalyst ?? []) usedPlugs.add(hash)
    for (const entry of columns) for (const [hash] of entry.pool) usedPlugs.add(hash)
  }

  const plugs: RollData['plugs'] = {}
  for (const hash of [...usedPlugs].toSorted((a, b) => a - b))
    plugs[hash] = describePlug(m, m.InventoryItem[hash]!, enhanced.pairs.get(hash), knownStats)

  const stats = Object.fromEntries(
    [...knownStats]
      .toSorted((a, b) => a - b)
      .map((hash) => [hash, nameOf(m.Stat[hash])])
      .filter(([, name]) => name !== ''),
  ) as Record<string, string>

  const rolls: RollData = {
    version: m.version,
    stats,
    statGroups,
    plugs,
    pools: pools.values,
    masterworks: masterworks.values,
    weapons,
  }
  return { catalog, rolls }
}

const isBig = (entry: unknown): entry is object =>
  typeof entry === 'object' && entry !== null && JSON.stringify(entry).length > 2000

/** One entry per line keeps the diffs of future updates small and readable. */
function toLines(value: object): string {
  const parts = Object.entries(value).map(([key, entry]) => {
    if (!isBig(entry)) return `${JSON.stringify(key)}:${JSON.stringify(entry)}`
    const rows = Array.isArray(entry)
      ? entry.map((row) => JSON.stringify(row))
      : Object.entries(entry).map(([k, row]) => `${JSON.stringify(k)}:${JSON.stringify(row)}`)
    const [open, close] = Array.isArray(entry) ? '[]' : '{}'
    return `${JSON.stringify(key)}:${open}\n${rows.join(',\n')}\n${close}`
  })
  return `{${parts.join(',\n')}}\n`
}

if (import.meta.main) {
  const m = await loadManifest()
  const evidence = await loadEvidence()
  const problems = new Problems()
  const { catalog, rolls } = buildDataset(m, evidence, problems)
  const { rolls: blind } = buildDataset(m, new Map(), new Problems())
  const previous = await readFile(join(DATA, 'catalog.json'), 'utf8').then(
    (text) => JSON.parse(text) as Catalog,
    () => undefined,
  )
  await validate({ m, evidence, catalog, rolls, blind, previous }, problems)

  if (problems.list.length > 0) {
    console.error(`${problems.list.length} problems, nothing written:`)
    for (const problem of problems.list.slice(0, 40)) console.error(`- ${problem}`)
    process.exit(1)
  }
  await mkdir(DATA, { recursive: true })
  for (const [name, value] of Object.entries({ catalog, rolls })) {
    const text = toLines(value)
    await writeFile(join(DATA, `${name}.json`), text)
    console.log(
      `${name}.json ${(text.length / 1024).toFixed(0)} KB, ${(gzipSync(text).length / 1024).toFixed(0)} KB compressed`,
    )
  }
}
