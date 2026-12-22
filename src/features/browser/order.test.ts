import { describe, expect, it } from 'vite-plus/test'

import { WeaponSearch } from '../../domain/search.ts'
import { armory } from '../../domain/test-armory.ts'
import { createRoll } from '../../storage/session.ts'
import { SORT_KEYS, sortHits } from './order.ts'

const hits = new WeaponSearch(armory).find('hand cannon')
const none = new Map()
const values = (key: 'name' | 'element' | 'release', reversed = false) =>
  sortHits(hits, key, reversed, none).map(({ weapon }) => weapon[key])

describe('sortHits', () => {
  it('sorts names from A to Z and back', () => {
    const names = values('name')
    expect(names).toEqual(names.toSorted((a, b) => String(a).localeCompare(String(b), 'en')))
    expect(values('name', true)).toEqual(names.toReversed())
  })

  it('starts with the newest release', () => {
    const releases = values('release').map(Number)
    expect(releases).toEqual(releases.toSorted((a, b) => b - a))
  })

  it("uses the game's order for elements", () => {
    expect([...new Set(values('element'))]).toEqual([
      'Kinetic',
      'Arc',
      'Solar',
      'Void',
      'Stasis',
      'Strand',
    ])
  })

  it('puts the weapons with the most rolls first and keeps the order of the others', () => {
    const [first, second] = [hits[40]!, hits[7]!]
    const sheets = new Map([
      [second.weapon.hash, [createRoll()]],
      [first.weapon.hash, [createRoll(), createRoll()]],
    ])
    const others = hits.filter((hit) => hit !== first && hit !== second)
    expect(sortHits(hits, 'rolls', false, sheets)).toEqual([first, second, ...others])
  })

  it('never loses a weapon', () => {
    for (const key of SORT_KEYS) expect(sortHits(hits, key, true, none)).toHaveLength(hits.length)
  })
})
