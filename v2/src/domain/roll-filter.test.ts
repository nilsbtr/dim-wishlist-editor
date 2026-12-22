import { describe, expect, it } from 'vite-plus/test'

import { findProblems, type RollBody } from './roll.ts'
import { filterRolls } from './roll-filter.ts'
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
})
