/**
 * Downloads the current manifest tables and the two community sources into `.cache`.
 * The version is always checked; a table is only downloaded when its path changed.
 *
 * Usage: node pipeline/fetch.ts [--evidence | --version]
 *   --evidence  also refreshes the snapshot of perks seen on real weapons
 *   --version   only prints the live manifest version
 */
import { mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'

import { snapshotEvidence } from './evidence.ts'
import { CACHE, cachePath, type ManifestIndex, TABLES } from './manifest.ts'

const BUNGIE = 'https://www.bungie.net'
const DIM_ENHANCED_URL =
  'https://raw.githubusercontent.com/DestinyItemManager/d2-additional-info/master/output/trait-to-enhanced-trait.json'

/** Bungie answers with a 5xx now and then, so one failure must not fail the daily job. */
async function get(url: string, attempts = 4): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(180_000) })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return Buffer.from(await response.arrayBuffer())
    } catch (error) {
      if (attempt === attempts) throw new Error(`Could not download ${url}`, { cause: error })
      await new Promise((resolve) => setTimeout(resolve, 2000 * 2 ** attempt))
    }
  }
}

/** Writes through a temporary name, so an interrupted download never looks complete. */
async function save(file: string, body: Buffer | string) {
  await writeFile(`${file}.part`, body)
  await rename(`${file}.part`, file)
}

const exists = (file: string) =>
  stat(file).then(
    () => true,
    () => false,
  )

const { Response } = JSON.parse(
  (await get(`${BUNGIE}/Platform/Destiny2/Manifest/`)).toString(),
) as {
  Response: {
    version: string
    jsonWorldComponentContentPaths: { en: Record<string, string> }
  }
}

if (process.argv.includes('--version')) {
  console.log(Response.version)
  process.exit()
}

await mkdir(CACHE, { recursive: true })
const paths = Object.fromEntries(
  TABLES.map((table) => {
    const path = Response.jsonWorldComponentContentPaths.en[`Destiny${table}Definition`]
    if (!path) throw new Error(`The manifest no longer lists ${table}`)
    return [table, path]
  }),
) as ManifestIndex['paths']

await Promise.all(
  TABLES.map(async (table) => {
    const file = cachePath(paths[table])
    if (await exists(file)) return
    const body = await get(BUNGIE + paths[table])
    JSON.parse(body.toString())
    await save(file, body)
    console.log(`Downloaded ${table} (${(body.length / 1e6).toFixed(1)} MB)`)
  }),
)

await save(join(CACHE, 'dim-enhanced.json'), await get(DIM_ENHANCED_URL))
// Written last: once the index names a version, all of its tables are on disk.
await save(join(CACHE, 'index.json'), JSON.stringify({ version: Response.version, paths }))

const current = new Set(TABLES.map((table) => basename(cachePath(paths[table]))))
for (const file of await readdir(CACHE)) {
  if (file.startsWith('Destiny') && !current.has(file)) await rm(join(CACHE, file))
}

if (process.argv.includes('--evidence')) await snapshotEvidence(get)
console.log(`Manifest ${Response.version}`)
