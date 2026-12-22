import { describe, expect, it } from 'vite-plus/test'

import { findProblems, type RollBody } from './roll.ts'
import { filterRolls, hasPicked, isForAll, rollFor } from './roll-filter.ts'
import { armory, perk } from './test-armory.ts'

const FATEBRINGER = 4184168210
const osmosis = perk(FATEBRINGER, 'Trait 1', 'Osmosis')
const firefly = perk(FATEBRINGER, 'Trait 2', 'Firefly')

const roll = (more: Partial<RollBody>): RollBody => ({
  verdict: 'good',
  usage: '',
  notes: '',
  perks: {},
  ...more,
})
const rolls = [
  roll({ usage: 'PvE', perks: { [osmosis.socket]: osmosis.option.hashes } }),
  roll({ usage: 'PvP', perks: { [firefly.socket]: firefly.option.hashes } }),
  roll({
    verdict: 'trash',
    usage: 'PvE',
    perks: {
      [osmosis.socket]: osmosis.option.hashes,
      [firefly.socket]: firefly.option.hashes,
    },
  }),
  roll({ usage: 'Gambit', perks: { [-1]: [1] } }),
]

describe('findProblems', () => {
  it('names rolls that never show up', () => {
    expect(findProblems(armory, FATEBRINGER, rolls)).toEqual([
      undefined,
      undefined,
      { coveredBy: 0, isUnmatched: false },
      { coveredBy: undefined, isUnmatched: true },
    ])
  })
})

describe('filterRolls', () => {
  const indexes = (...kinds: Parameters<typeof filterRolls>[3]) =>
    filterRolls(armory, FATEBRINGER, rolls, kinds).map((found) => rolls.indexOf(found))

  it('keeps everything without a filter', () => {
    expect(indexes()).toEqual([0, 1, 2, 3])
  })

  it('takes either of two alternatives, but needs every group', () => {
    expect(indexes('good')).toEqual([0, 1, 3])
    expect(indexes('good', 'trash')).toEqual([0, 1, 2, 3])
    expect(indexes('PvE', 'PvP')).toEqual([0, 1, 2])
    expect(indexes('good', 'PvE')).toEqual([0])
    expect(indexes('problem')).toEqual([2, 3])
    expect(indexes('problem', 'trash')).toEqual([2])
    expect(indexes('problem', 'PvP')).toEqual([])
  })

  it('finds rolls that mark every copy', () => {
    const forAll = roll({ perks: { [osmosis.socket]: [] } })
    expect(isForAll(forAll)).toBe(true)
    expect(rolls.some(isForAll)).toBe(false)
    expect(filterRolls(armory, FATEBRINGER, [...rolls, forAll], ['any'])).toEqual([forAll])
  })
})

describe('rollFor', () => {
  const both = [osmosis.option.hashes, firefly.option.hashes]

  it('needs one perk for everything that is asked', () => {
    expect(rolls.map((each) => hasPicked(each, both))).toEqual([false, false, true, false])
    expect(hasPicked(rolls[0]!, [osmosis.option.hashes])).toBe(true)
    expect(hasPicked(rolls[0]!, [])).toBe(false)
  })

  it('prefers a roll with the perks among those that fit', () => {
    const find = (...rest: [Parameters<typeof rollFor>[3], number[][]]) =>
      rolls.indexOf(rollFor(armory, FATEBRINGER, rolls, ...rest)!)
    expect(find([], [])).toBe(0)
    expect(find([], [firefly.option.hashes])).toBe(1)
    expect(find([], both)).toBe(2)
    expect(find(['good'], both)).toBe(0)
    expect(find(['problem', 'PvP'], both)).toBe(-1)
  })
})
