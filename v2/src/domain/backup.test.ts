import { describe, expect, it } from 'vite-plus/test'

import { readWishlistFile, writeBackup } from './backup.ts'
import { DEFAULT_OPTIONS } from './dim/serialize.ts'
import type { RollContent } from './roll.ts'
import { armory, perk } from './test-armory.ts'

const FATEBRINGER = 4184168210
const barrel = perk(FATEBRINGER, 'Barrel', 'Smallbore')
const trait = perk(FATEBRINGER, 'Trait 2', 'Firefly')
const perks = { [barrel.socket]: barrel.option.hashes, [trait.socket]: trait.option.hashes }
const read = (json: unknown) => readWishlistFile(armory, JSON.stringify(json))

const rolls: RollContent[] = [
  { weapon: FATEBRINGER, verdict: 'good', usage: 'PvE', notes: 'Line\nbreak | bar', perks },
  { weapon: FATEBRINGER, verdict: 'trash', usage: '', notes: '', perks: {} },
]

describe('own format', () => {
  it('returns exactly what was saved', () => {
    const list = { name: 'My list', description: 'Test', options: DEFAULT_OPTIONS, rolls }
    expect(readWishlistFile(armory, writeBackup(list))).toEqual({
      ...list,
      lines: 2,
      skipped: { weapon: 0, wildcard: 0, format: 0 },
      unmatched: 0,
    })
  })

  it('keeps unknown perks and finds moved columns', () => {
    const moved = { ...rolls[0]!, perks: { 40: barrel.option.hashes, 41: [123] } }
    const text = writeBackup({
      name: '',
      description: '',
      options: DEFAULT_OPTIONS,
      rolls: [moved],
    })
    const list = readWishlistFile(armory, text)!
    expect(list.rolls[0]!.perks).toEqual({ [barrel.socket]: barrel.option.hashes, [-1]: [123] })
    expect(list.unmatched).toBe(1)
  })
})

describe('files of the first editor', () => {
  const old = {
    usage: 'pve',
    notes: 'Good',
    perkHashes: [barrel.option.hashes, [], trait.option.hashes, []],
  }
  const expected = [{ weapon: FATEBRINGER, verdict: 'good', usage: 'PvE', notes: 'Good', perks }]

  it('reads version 2', () => {
    const list = read({
      version: 2,
      name: 'Old',
      description: '',
      weapons: { [FATEBRINGER]: [old] },
    })
    expect(list).toMatchObject({ name: 'Old', rolls: expected, unmatched: 0 })
  })

  it('reads version 1 and the browser data', () => {
    const record = {
      id: 'a',
      name: 'Old',
      description: '',
      weapons: { [FATEBRINGER]: { weaponHash: FATEBRINGER, rolls: [{ id: 'b', ...old }] } },
      createdAt: '2025-01-01',
    }
    expect(read(record)?.rolls).toEqual(expected)
    expect(read({ version: 1, metadata: {}, wishlist: record })?.rolls).toEqual(expected)
  })

  it('counts weapons that do not exist', () => {
    const list = read({ version: 2, name: 'Old', weapons: { 1: [old], [FATEBRINGER]: [old] } })
    expect(list?.rolls).toHaveLength(1)
    expect(list?.skipped.weapon).toBe(1)
  })
})

it('reads DIM files and refuses everything else', () => {
  const line = `title:From DIM\ndimwishlist:item=${FATEBRINGER}&perks=${trait.option.hashes[0]}`
  expect(readWishlistFile(armory, line)).toMatchObject({ name: 'From DIM', lines: 1 })
  for (const text of ['', 'hello', '{', '{}', '[1]', '<html></html>', '{"version":3}'])
    expect(readWishlistFile(armory, text), text).toBeUndefined()
})
