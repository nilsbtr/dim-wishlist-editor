/**
 * Which perks have been seen on real, equipped weapons. Bungie flags every perk as rollable, even
 * impossible ones, so this is the only independent signal for "can this really drop".
 *
 * Source: github.com/devinamar/d2-perk-popularity (MIT). A compact snapshot is committed, so the
 * pipeline keeps working if that project ever disappears.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const URL = 'https://raw.githubusercontent.com/devinamar/d2-perk-popularity/data/perk_scores.json'
const FILE = join(import.meta.dirname, 'evidence/observed.json')

interface Observed {
  /** Copies the shares are based on. */
  copies: number
  /** Names of all perks seen at least once. */
  perks: Set<string>
}
export type Evidence = Map<number, Observed>

interface Snapshot {
  source: string
  license: string
  updated: string
  names: string[]
  weapons: Record<string, [copies: number, ...names: number[]]>
}

interface Scores {
  generated_at: string
  [side: string]: unknown
}
interface ScoredWeapon {
  item_hashes: number[]
  players: number
  columns: { perks: { perk: string; share: number }[] }[]
}

export async function loadEvidence(): Promise<Evidence> {
  const { names, weapons } = JSON.parse(await readFile(FILE, 'utf8')) as Snapshot
  return new Map(
    Object.entries(weapons).map(([hash, [copies, ...perks]]) => [
      Number(hash),
      { copies, perks: new Set(perks.map((index) => names[index]!)) },
    ]),
  )
}

/** Adds the latest observations. A perk that was seen once stays seen, so evidence only grows. */
export async function snapshotEvidence(get: (url: string) => Promise<Buffer>) {
  const scores = JSON.parse((await get(URL)).toString()) as Scores
  const evidence: Evidence = await loadEvidence().catch(() => new Map())
  const latest = new Map<number, number>()

  for (const side of ['pve', 'pvp']) {
    for (const weapon of scores[side] as ScoredWeapon[]) {
      // Shares of merged weapons cannot be traced to one version, whose pool may differ.
      const [hash] = weapon.item_hashes
      if (hash === undefined || weapon.item_hashes.length > 1) continue
      const seen = evidence.get(hash) ?? { copies: 0, perks: new Set() }
      for (const { perks } of weapon.columns)
        // The source also lists perks nobody had, with a share of zero.
        for (const { perk, share } of perks) if (share > 0) seen.perks.add(perk)
      latest.set(hash, (latest.get(hash) ?? 0) + weapon.players)
      evidence.set(hash, seen)
    }
  }

  const names = [...new Set([...evidence.values()].flatMap((seen) => [...seen.perks]))].toSorted()
  const index = new Map(names.map((name, i) => [name, i]))
  const rows = [...evidence]
    .toSorted(([a], [b]) => a - b)
    .map(([hash, seen]) => {
      const copies = Math.max(seen.copies, latest.get(hash) ?? 0)
      const perks = [...seen.perks].map((name) => index.get(name)!).toSorted((a, b) => a - b)
      return `"${hash}":${JSON.stringify([copies, ...perks])}`
    })
  await mkdir(dirname(FILE), { recursive: true })
  await writeFile(
    FILE,
    `{"source":"https://github.com/devinamar/d2-perk-popularity","license":"MIT, Copyright (c) 2026 Devin Martin","updated":"${scores.generated_at.slice(0, 10)}",\n` +
      `"names":${JSON.stringify(names)},\n"weapons":{\n${rows.join(',\n')}\n}}\n`,
  )
  console.log(`Real-copy evidence: ${evidence.size} weapons`)
}
