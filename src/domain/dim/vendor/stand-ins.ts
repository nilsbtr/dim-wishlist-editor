/** The few pieces of DIM that its wish list code imports, reduced to what the tests need. */
import rolls from '../../../../data/rolls.json' with { type: 'json' }

// Our links are checked against DIM's own table whenever the dataset is built.
const toEnhanced = new Map(
  Object.entries(rolls.plugs as Record<string, { enhanced?: { hash: number } }>).flatMap(
    ([hash, plug]) => (plug.enhanced ? [[Number(hash), plug.enhanced.hash] as const] : []),
  ),
)
const toBase = new Map([...toEnhanced].map(([base, enhanced]) => [enhanced, base]))

export const normalizeToEnhanced = (hash: number) => toEnhanced.get(hash) ?? hash
export const normalizeToUnenhanced = (hash: number) => toBase.get(hash) ?? hash

export const emptySet = () => new Set()
export const timer = () => () => {}
export const warnLog = () => {}

const FRAMES = 1
/** Only decides which perks get highlighted. The tests use frames for every perk. */
export const PlugCategoryHashes = { Frames: FRAMES }
export const ItemCategoryHashes = {}
export const BucketHashes = {}

export interface DimPlug {
  plugDef: { hash: number; plug: { plugCategoryHash: number } }
}
export interface DimItem {
  hash: number
  itemCategoryHashes: number[]
  sockets: { allSockets: { plugged: DimPlug; plugOptions: DimPlug[] }[] }
}

/** A weapon in someone's vault: its perks per column, the first of each is active. */
export function createDrop(hash: number, columns: number[][]): DimItem {
  const plugs = columns.map((perks) =>
    perks.map((perk) => ({ plugDef: { hash: perk, plug: { plugCategoryHash: FRAMES } } })),
  )
  return {
    hash,
    itemCategoryHashes: [],
    sockets: {
      allSockets: plugs.map((plugOptions) => ({ plugged: plugOptions[0]!, plugOptions })),
    },
  }
}
