import { describe, expect, it } from 'vite-plus/test'

import { WeaponSearch } from '../../domain/search.ts'
import { armory, perk } from '../../domain/test-armory.ts'
import { createRoll } from '../../storage/session.ts'
import { resultsFor, sortingOf } from './results.ts'

const search = new WeaponSearch(armory)
const weapon = (name: string) => armory.catalog.weapons.find((each) => each.name === name)!.hash
const [fatebringer, outlaw] = [4184168210, weapon("Luna's Howl")]
const firefly = perk(fatebringer, 'Trait 2', 'Firefly')
const osmosis = perk(fatebringer, 'Trait 1', 'Osmosis')
const [first, second] = [
  createRoll({ perks: { [osmosis.socket]: osmosis.option.hashes } }),
  createRoll({ perks: { [firefly.socket]: firefly.option.hashes } }),
]
const sheets = new Map([
  [outlaw, [createRoll()]],
  [fatebringer, [first, second]],
])
const results = (params: Parameters<typeof resultsFor>[1]) =>
  resultsFor({ armory, search, sheets }, params)
const hashes = (params: Parameters<typeof resultsFor>[1]) =>
  results(params).hits.map((hit) => hit.weapon.hash)

describe('resultsFor', () => {
  it('lists the wishlist by name', () => {
    expect(hashes({ mine: true })).toEqual([fatebringer, outlaw])
    expect(hashes({ mine: true, sort: 'name', reversed: true })).toEqual([outlaw, fatebringer])
    expect(hashes({})).toHaveLength(armory.catalog.weapons.length)
  })

  it('shows the roll that has the perks', () => {
    const { own, asksForPerks } = results({ mine: true, q: 'firefly' })
    expect(asksForPerks).toBe(true)
    expect(own.find((hit) => hit.weapon.hash === fatebringer)).toMatchObject({
      shown: second,
      isPicked: true,
    })
    expect(results({ mine: true, q: 'hand cannon' }).asksForPerks).toBe(false)
  })

  it('tells rolls from possibilities', () => {
    const { own, withPicks } = results({ mine: true, q: 'frenzy' })
    expect(own.map((hit) => hit.weapon.hash)).toContain(fatebringer)
    expect(withPicks).toEqual([])
    expect(hashes({ mine: true, q: 'frenzy', picked: true })).toEqual([])
    expect(hashes({ mine: true, q: 'firefly', picked: true })).toEqual([fatebringer])
    // Only a search for perks can be about rolls.
    expect(hashes({ mine: true, q: 'hand cannon', picked: true })).toHaveLength(2)
  })

  it('says what it searched for instead', () => {
    expect(results({ q: 'fatebrnger' }).corrected).toBe('fatebringer')
    expect(hashes({ q: 'fatebrnger' })).toEqual(hashes({ q: 'fatebringer' }))
  })
})

it('never sorts the wishlist by a column it does not have', () => {
  expect(sortingOf({ mine: true, sort: 'release', reversed: true })).toEqual({
    key: undefined,
    reversed: false,
  })
  expect(sortingOf({ sort: 'release', reversed: true })).toEqual({ key: 'release', reversed: true })
})
