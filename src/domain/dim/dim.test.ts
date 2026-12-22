/** Runs our exports through DIM's own parser and matcher. */
import { existsSync, readFileSync } from 'node:fs'

import { describe, expect, it } from 'vite-plus/test'

import { chosenColumns, type RollContent } from '../roll.ts'
import { armory, perk as findPerk } from '../test-armory.ts'
import { parseWishlist } from './parse.ts'
import { type ExportOptions, serializeWishlist } from './serialize.ts'
import { createDrop, type DimItem } from './vendor/stand-ins.ts'
import { toWishList } from './vendor/wishlist-file.ts'
import { getInventoryWishListRoll } from './vendor/wishlists.ts'

const readWithDim = (text: string) => toWishList([[undefined, text]])

function dimVerdict(text: string, drop: DimItem) {
  const byItem = Map.groupBy(readWithDim(text).wishListRolls, (roll) => roll.itemHash)
  const match = getInventoryWishListRoll(drop, byItem)
  return match && { verdict: match.isUndesirable ? 'trash' : 'good', notes: match.notes }
}

const plain: ExportOptions = { usageInNotes: false, partial: 0, duplicates: false }
const exported = (rolls: RollContent[], options = plain) =>
  serializeWishlist(armory, { name: 'Test', description: '', options, rolls })

const FATEBRINGER = armory.catalog.weapons.find(
  ({ name, release }) => name === 'Fatebringer' && release === 820,
)!.hash
const columns = armory.columns(FATEBRINGER)
const hash = (column: number, option: number) => columns[column]!.options[option]!.hashes[0]!
const socket = (column: number) => columns[column]!.socket

const roll = (perks: Record<number, number[]>, more: Partial<RollContent> = {}): RollContent => ({
  weapon: FATEBRINGER,
  verdict: 'good',
  usage: '',
  notes: '',
  ...more,
  perks: Object.fromEntries(
    Object.entries(perks).map(([column, options]) => [
      socket(Number(column)),
      options.map((option) => hash(Number(column), option)),
    ]),
  ),
})
const drop = (...options: number[]) =>
  createDrop(
    FATEBRINGER,
    options.map((option, column) => [hash(column, option)]),
  )

describe('export', () => {
  it('writes one line per combination', () => {
    const { text, lines } = exported([roll({ 0: [0, 1], 1: [0, 1, 2], 2: [0] })])
    expect(lines).toBe(6)
    expect(readWithDim(text).wishListRolls).toHaveLength(6)
  })

  it('keeps notes with bars, line breaks and usage intact', () => {
    const { text } = exported(
      [roll({ 2: [0] }, { usage: 'PvE', notes: 'Fun | strong\r\nKeep!' })],
      {
        ...plain,
        usageInNotes: true,
      },
    )
    expect(dimVerdict(text, drop(0, 0, 0))?.notes).toBe('PvE: Fun / strong\nKeep!')
  })

  it('does not let notes leak into the next roll', () => {
    const { text } = exported([roll({ 2: [0] }, { notes: 'First' }), roll({ 2: [1] })])
    expect(dimVerdict(text, drop(0, 0, 1))).toEqual({ verdict: 'good', notes: undefined })
  })

  it('marks trash', () => {
    const { text } = exported([roll({ 2: [0] }, { verdict: 'trash', notes: 'Skip' })])
    expect(dimVerdict(text, drop(3, 3, 0))).toEqual({ verdict: 'trash', notes: 'Skip' })
  })

  it('writes a roll without perks as "any copy"', () => {
    const { text } = exported([roll({}, { notes: 'Any' })])
    expect(dimVerdict(text, drop(3, 3, 3))?.notes).toBe('Any')
  })

  it('never lets a partial match hide a full roll', () => {
    const { text } = exported(
      [
        roll({ 0: [0], 1: [0], 2: [0] }, { notes: 'One' }),
        roll({ 0: [1], 1: [1], 2: [0] }, { notes: 'Two' }),
      ],
      { ...plain, partial: 2 },
    )
    expect(dimVerdict(text, drop(0, 0, 0))?.notes).toBe('One')
    expect(dimVerdict(text, drop(1, 1, 0))?.notes).toBe('Two')
    expect(dimVerdict(text, drop(5, 0, 0))?.notes).toBe('Partial match, other barrel\nOne')
    expect(dimVerdict(text, drop(5, 5, 0))?.notes).toBe(
      'Partial match, other barrel and magazine\nOne',
    )
    expect(dimVerdict(text, drop(0, 0, 1))).toBeUndefined()
  })

  it('lets DIM mark the preferred perk if a drop offers several', () => {
    for (const barrels of [
      [1, 4],
      [4, 1],
    ]) {
      const { text } = exported([roll({ 0: barrels, 2: [0] })])
      const both = createDrop(FATEBRINGER, [[hash(0, 1), hash(0, 4)], [hash(2, 0)]])
      const byItem = Map.groupBy(readWithDim(text).wishListRolls, (line) => line.itemHash)
      const marked = getInventoryWishListRoll(both, byItem)!.wishListPerks
      expect(marked).toEqual(new Set([hash(0, barrels[0]!), hash(2, 0)]))
      // An import must keep the preference too.
      const { rolls } = parseWishlist(armory, text)
      expect(rolls[0]!.perks[socket(0)]).toEqual(barrels.map((option) => hash(0, option)))
    }
  })

  it('matches enhanced copies through the base perk', () => {
    const { text } = exported([roll({ 2: [0] })])
    const enhanced = armory.plug(hash(2, 0))!.enhanced!.hash
    expect(dimVerdict(text, createDrop(FATEBRINGER, [[enhanced]]))?.verdict).toBe('good')
  })
})

describe('duplicate weapons', () => {
  const shared: ExportOptions = { ...plain, duplicates: true }
  /** The same Nightshade twice, one of them with an origin trait. */
  const [withOrigin, without] = [true, false].map(
    (has) =>
      armory.catalog.weapons.find(
        ({ name, hash: weapon }) =>
          name === 'Nightshade' &&
          armory.distinction(weapon) === `with${has ? '' : 'out'} Accelerated Assault`,
      )!.hash,
  ) as [number, number]
  const trait = (weapon: number, option: number) => {
    const column = armory.columns(weapon).find(({ label }) => label === 'Trait 1')!
    return { socket: column.socket, hash: column.options[option]!.hashes[0]! }
  }
  const wish = (weapon: number, option: number, more: Partial<RollContent> = {}): RollContent => ({
    weapon,
    verdict: 'good',
    usage: '',
    notes: '',
    perks: { [trait(weapon, option).socket]: [trait(weapon, option).hash] },
    ...more,
  })
  const found = (text: string, weapon: number, option: number) =>
    dimVerdict(text, createDrop(weapon, [[trait(weapon, option).hash]]))

  it('get the rolls too, unless that is turned off', () => {
    const rolls = [wish(without, 0, { notes: 'Mine' }), wish(without, 1, { verdict: 'trash' })]
    const { text, duplicates } = exported(rolls, shared)
    expect(duplicates).toBe(1)
    for (const weapon of [without, withOrigin]) {
      expect(found(text, weapon, 0)).toEqual({ verdict: 'good', notes: 'Mine' })
      expect(found(text, weapon, 1)?.verdict).toBe('trash')
    }
    const off = exported(rolls)
    expect(off.duplicates).toBe(0)
    expect(found(off.text, without, 0)?.verdict).toBe('good')
    expect(found(off.text, withOrigin, 0)).toBeUndefined()
  })

  it('keep their own rolls in front', () => {
    const rolls = [wish(without, 0), wish(withOrigin, 0, { verdict: 'trash' })]
    const { text } = exported(rolls, { ...shared, partial: 2 })
    expect(found(text, without, 0)?.verdict).toBe('good')
    expect(found(text, withOrigin, 0)?.verdict).toBe('trash')
  })

  it('do not get a roll that needs a perk they lack', () => {
    const { socket: origin, option } = findPerk(withOrigin, 'Origin Trait', 'Accelerated Assault')
    const needsOrigin = wish(withOrigin, 0)
    needsOrigin.perks[origin] = option.hashes
    const { text, duplicates } = exported([needsOrigin], shared)
    expect(duplicates).toBe(0)
    expect(found(text, without, 0)).toBeUndefined()
  })

  it('are the normal version and all colors of the holofoil, but no other release', () => {
    const heron = armory.catalog.weapons.find(
      ({ name, tags }) => name === 'The Heron' && !tags?.includes('holofoil'),
    )!
    expect(armory.duplicatesOf(heron.hash)).toHaveLength(4)
    expect(exported([wish(heron.hash, 0)], shared).duplicates).toBe(4)
    expect(armory.versionsOf(FATEBRINGER).length).toBeGreaterThan(0)
    expect(exported([roll({ 2: [0] })], shared).duplicates).toBe(0)
  })
})

/** Small seeded generator, so a failure can be repeated. */
function createRandom(seed: number) {
  let state = seed
  const next = (below: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor((state / 2 ** 32) * below)
  }
  return next
}

it('DIM agrees with the editor on random lists and drops', () => {
  const random = createRandom(7)
  const weapons = armory.catalog.weapons.filter((weapon) => armory.columns(weapon.hash).length >= 4)
  let matched = 0

  for (let round = 0; round < 400; round++) {
    const weapon = weapons[random(weapons.length)]!.hash
    const pools = armory
      .columns(weapon)
      // A perk in two columns would let DIM match it in either, which a drop here cannot show.
      .map((column) => ({ ...column, options: column.options.slice(0, 3) }))
    const names = pools.flatMap(({ options }) => options.map(({ name }) => name))
    if (new Set(names).size < names.length) continue

    const rolls = Array.from({ length: 1 + random(4) }, (_, index): RollContent => ({
      weapon,
      verdict: random(3) === 0 ? 'trash' : 'good',
      usage: '',
      notes: `Roll ${index}`,
      perks: Object.fromEntries(
        pools.flatMap(({ socket: key, options }) => {
          const picked = options.filter(() => random(2) === 0).flatMap(({ hashes }) => hashes)
          return picked.length > 0 && random(3) > 0 ? [[key, picked]] : []
        }),
      ),
    }))
    const { text } = exported(rolls)
    // Reading our own file back must not change what it means either.
    const again = exported(parseWishlist(armory, text).rolls).text

    for (let copy = 0; copy < 12; copy++) {
      const perks = new Map(
        pools.map(({ socket: key, options }) => {
          const { hashes } = options[random(options.length)]!
          return [key, hashes[random(hashes.length)]!]
        }),
      )
      const expected = rolls.find(({ perks: wanted }) =>
        chosenColumns(wanted).every(([key, hashes]) => hashes.includes(perks.get(key)!)),
      )
      const item = createDrop(
        weapon,
        [...perks.values()].map((perk) => [perk]),
      )
      const result = expected && { verdict: expected.verdict, notes: expected.notes }
      if (result) matched++
      expect(dimVerdict(text, item)).toEqual(result)
      expect(dimVerdict(again, item)).toEqual(result)
    }
  }
  expect(matched).toBeGreaterThan(500)
})

/**
 * The two big community lists are not part of the repository. Download them to `.cache/lists` to
 * run this: voltron.txt from 48klocs/dim-wish-list-sources and jat.txt from
 * dsf000z/JAT-wishlists-bundler.
 */
describe.each(['voltron', 'jat'])('community list %s', (name) => {
  const file = new URL(`../../../.cache/lists/${name}.txt`, import.meta.url)

  // The largest list has 295,000 lines, so a busy computer needs more than the usual 5 seconds.
  it.skipIf(!existsSync(file))(
    'means the same after import and export',
    { timeout: 60_000 },
    () => {
      const original = readFileSync(file, 'utf8')
      const start = performance.now()
      const list = parseWishlist(armory, original)
      const parsed = performance.now()
      const { text } = exported(list.rolls, { ...plain, usageInNotes: true })
      console.log(
        `${name}: ${list.lines} lines became ${list.rolls.length} rolls in ${Math.round(parsed - start)} ms, ` +
          `${list.unmatched} with unmatched perks, skipped ${JSON.stringify(list.skipped)}`,
      )

      // First occurrence wins in DIM, so compare verdict and notes of the first line per combination.
      const combinations = (source: string) => {
        const result = new Map<string, string>()
        for (const line of readWithDim(source).wishListRolls) {
          const { itemHash, recommendedPerks, isUndesirable, notes } = line
          if (!armory.weapon(itemHash)) continue
          const perks = [...new Set([...recommendedPerks].map((perk) => armory.baseOf(perk)))]
          const key = `${itemHash};${perks.toSorted((a, b) => a - b).join()}`
          if (!result.has(key))
            result.set(key, `${isUndesirable ? 'trash' : 'good'} ${notes?.trim() ?? ''}`)
        }
        return result
      }
      const [before, after] = [combinations(original), combinations(text)]
      expect(after.size).toBe(before.size)
      expect([...before].filter(([key, meaning]) => after.get(key) !== meaning)).toEqual([])
    },
  )
})
