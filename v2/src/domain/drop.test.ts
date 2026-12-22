import { describe, expect, it } from 'vite-plus/test'

import type { PerkOption } from './armory.ts'
import {
  DEFAULT_OPTIONS,
  entriesOf,
  type ExportOptions,
  serializeWishlist,
} from './dim/serialize.ts'
import { createDrop } from './dim/vendor/stand-ins.ts'
import { toWishList } from './dim/vendor/wishlist-file.ts'
import { getInventoryWishListRoll } from './dim/vendor/wishlists.ts'
import { compare, type Drop, judge, missesOf, randomDrop } from './drop.ts'
import type { Perks, RollContent } from './roll.ts'
import { armory } from './test-armory.ts'

/** Repeats the same numbers every time. */
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state * 48_271) % 2_147_483_647
    return state / 2_147_483_647
  }
}

const namesOf = (drop: Drop) => [...drop.values()].map((options) => options.map(({ name }) => name))
const FATEBRINGER = armory.catalog.weapons.find(
  ({ name, release }) => name === 'Fatebringer' && release === 820,
)!.hash
const columns = armory.columns(FATEBRINGER)

const roll = (perks: Perks, more: Partial<RollContent> = {}): RollContent => ({
  weapon: FATEBRINGER,
  verdict: 'good',
  usage: '',
  notes: '',
  perks,
  ...more,
})

describe('randomDrop', () => {
  it('has one perk that can drop in every column, on every weapon', () => {
    const random = seeded(1)
    for (const { hash } of armory.catalog.weapons) {
      const drop = randomDrop(armory.columns(hash), {}, random)
      for (const { socket, options } of armory.columns(hash)) {
        const dropped = drop.get(socket)!
        const isGiven = options.every(({ status }) => status === 'always')
        expect(dropped).toHaveLength(isGiven ? options.length : 1)
        const isUnlikely = ({ status }: PerkOption) => status === 'unlikely'
        expect(dropped.some(isUnlikely)).toBe(options.every(isUnlikely))
      }
    }
  })

  it('can be asked to fit a roll', () => {
    const wanted = columns[2]!.options[1]!
    const perks = { [columns[2]!.socket]: wanted.hashes }
    for (let seed = 1; seed < 40; seed++) {
      const drop = randomDrop(columns, perks, seeded(seed))
      expect(namesOf(drop)[2]).toEqual([wanted.name])
      expect(judge([{ perks }], drop).match).toBeDefined()
    }
  })
})

describe('judge', () => {
  const [barrel, magazine, trait] = columns
  const drop = (...options: number[]): Drop =>
    new Map(
      options.map((option, index) => [columns[index]!.socket, [columns[index]!.options[option]!]]),
    )
  const pick = (column: number, ...options: number[]): Perks => ({
    [columns[column]!.socket]: options.flatMap(
      (option) => columns[column]!.options[option]!.hashes,
    ),
  })

  it('takes the first that fits', () => {
    const entries = [
      { id: 1, perks: { ...pick(0, 0), ...pick(2, 0) } },
      { id: 2, perks: pick(2, 0, 1) },
      { id: 3, perks: {} },
    ]
    expect(judge(entries, drop(0, 0, 0)).match?.id).toBe(1)
    expect(judge(entries, drop(1, 0, 1)).match?.id).toBe(2)
    expect(judge(entries, drop(1, 0, 2)).match?.id).toBe(3)
  })

  it('names the closest one if nothing fits', () => {
    const entries = [
      { id: 1, perks: { ...pick(0, 0), ...pick(1, 0), ...pick(2, 0) } },
      { id: 2, perks: { ...pick(1, 1), ...pick(2, 1) } },
    ]
    const { match, closest } = judge(entries, drop(0, 0, 1))
    expect(match).toBeUndefined()
    expect(closest).toMatchObject({ entry: { id: 1 }, fits: 2, of: 3 })
    expect(compare(entries[0]!.perks, drop(0, 0, 1))).toEqual(
      new Map([
        [barrel!.socket, true],
        [magazine!.socket, true],
        [trait!.socket, false],
      ]),
    )
    expect(judge([], drop(0, 0, 0))).toEqual({ match: undefined, closest: undefined })
  })

  it('says which roll came close before the one that decides', () => {
    const entries = [
      { id: 1, perks: { ...pick(0, 0), ...pick(1, 0), ...pick(2, 0) } },
      { id: 2, perks: pick(2, 1) },
      { id: 3, perks: { ...pick(1, 0), ...pick(2, 2) } },
    ]
    const dropped = drop(0, 0, 1)
    expect(judge(entries, dropped)).toMatchObject({
      match: { id: 2 },
      closest: { entry: { id: 1 }, fits: 2, of: 3 },
    })
    expect(missesOf(entries[0]!.perks, dropped)).toEqual([
      [trait!.socket, trait!.options[0]!.hashes],
    ])
    expect(judge(entries.slice(1), dropped).closest).toBeUndefined()
  })

  it('never matches a perk the weapon does not have', () => {
    expect(judge([{ perks: { ...pick(2, 0), [-1]: [1] } }], drop(0, 0, 0)).match).toBeUndefined()
  })

  it('agrees with DIM on thousands of copies', () => {
    const random = seeded(7)
    const some = (column: number) => {
      const { socket, options } = columns[column]!
      const picked = options.filter(() => random() < 0.45)
      return picked.length > 0 ? { [socket]: picked.flatMap(({ hashes }) => hashes) } : {}
    }
    let marked = 0
    for (const partial of [0, 1, 2] as const) {
      const options: ExportOptions = { ...DEFAULT_OPTIONS, partial, duplicates: false }
      for (let list = 0; list < 25; list++) {
        const rolls = Array.from({ length: 4 }, (_, index) =>
          roll(
            { ...some(0), ...some(1), ...some(2), ...some(3) },
            { notes: `Roll ${index}`, verdict: random() < 0.25 ? 'trash' : 'good' },
          ),
        )
        const { text } = serializeWishlist(armory, { name: '', description: '', options, rolls })
        const lines = Map.groupBy(
          toWishList([[undefined, text]]).wishListRolls,
          ({ itemHash }) => itemHash,
        )
        const entries = entriesOf(armory, FATEBRINGER, rolls, options)
        for (let copy = 0; copy < 40; copy++) {
          const dropped = randomDrop(columns, {}, random)
          const item = createDrop(
            FATEBRINGER,
            [...dropped.values()].map((all) => all.flatMap(({ hashes }) => hashes)),
          )
          const dim = getInventoryWishListRoll(item, lines)
          const { match } = judge(entries, dropped)
          expect(match?.roll.notes).toBe(dim?.notes?.split('\n').at(-1))
          expect(match?.roll.verdict === 'trash').toBe(dim?.isUndesirable ?? false)
          if (match) marked++
        }
      }
    }
    expect(marked).toBeGreaterThan(300)
  })
})
