import { describe, expect, it } from 'vite-plus/test'

import {
  type Perks,
  adaptPerks,
  chosenOptions,
  countLines,
  describeRoll,
  findHidden,
  isSameRoll,
  isChosen,
  movePerk,
  placeGroups,
  onlyPerk,
  togglePerk,
} from './roll.ts'
import { armory, perk } from './test-armory.ts'

/** Four releases of one weapon with partly different perks. */
const FATEBRINGER = { old: 2171478765, oldTimelost: 1216319404, new: 4184168210 }
const COLD_FRONT = 1506719573

describe('togglePerk', () => {
  const barrel = perk(FATEBRINGER.new, 'Barrel', 'Arrowhead Brake')
  const other = perk(FATEBRINGER.new, 'Barrel', 'Smallbore')

  it('adds alternatives and leaves no empty column behind', () => {
    const one = togglePerk({}, barrel.socket, barrel.option)
    const two = togglePerk(one, barrel.socket, other.option)
    expect(countLines(two)).toBe(2)
    expect(togglePerk(two, barrel.socket, other.option)).toEqual(one)
    expect(togglePerk(one, barrel.socket, barrel.option)).toEqual({})
  })

  it('can take one perk instead of all others in its column', () => {
    const trait = perk(FATEBRINGER.new, 'Trait 1', 'Osmosis')
    const start = togglePerk({}, trait.socket, trait.option)
    const both = [barrel, other].reduce(
      (perks, { socket, option }) => togglePerk(perks, socket, option),
      start,
    )
    expect(onlyPerk(both, barrel.socket, other.option)).toEqual(
      togglePerk(start, barrel.socket, other.option),
    )
  })

  it('treats two versions of the same perk as one choice', () => {
    const column = armory
      .columns(COLD_FRONT)
      .find(({ options }) => options.some(({ hashes }) => hashes.length > 1))!
    const twin = column.options.find(({ hashes }) => hashes.length > 1)!
    const chosen = togglePerk({}, column.socket, twin)
    expect(chosen[column.socket]).toEqual(twin.hashes)
    expect(togglePerk(chosen, column.socket, twin)).toEqual({})
    // An imported list may contain only one of them.
    const partly = { [column.socket]: [twin.hashes[0]!] }
    expect(isChosen(partly, column.socket, twin)).toBe(true)
    expect(togglePerk(partly, column.socket, twin)).toEqual({})
  })
})

describe('order of preference', () => {
  const column = armory.columns(FATEBRINGER.new).find(({ label }) => label === 'Barrel')!
  const names = (perks: Record<number, number[]>) =>
    chosenOptions(column, perks).map(({ name }) => name)
  const pick = (...wanted: string[]) =>
    wanted.reduce<Perks>(
      (perks, name) =>
        togglePerk(perks, column.socket, perk(FATEBRINGER.new, 'Barrel', name).option),
      {},
    )

  it('starts with the order in which perks were picked', () => {
    expect(names(pick('Smallbore', 'Arrowhead Brake'))).toEqual(['Smallbore', 'Arrowhead Brake'])
  })

  it('can be changed without losing anything', () => {
    const perks = pick('Smallbore', 'Arrowhead Brake', 'Full Bore')
    expect(names(movePerk(perks, column, 2, 0))).toEqual([
      'Full Bore',
      'Smallbore',
      'Arrowhead Brake',
    ])
    const unknown: Perks = { [column.socket]: [1, ...perks[column.socket]!] }
    expect(movePerk(unknown, column, 0, 1)[column.socket]).toContain(1)
    expect(movePerk({}, column, 0, 1)).toEqual({})
  })
})

describe('findHidden', () => {
  it('finds rolls that an earlier roll always wins against', () => {
    const rolls = [{ 1: [1, 2], 3: [5] }, { 1: [1], 3: [5], 4: [7] }, { 3: [5] }, { 3: [5, 6] }, {}]
    expect(findHidden(rolls.map((perks) => ({ perks })))).toEqual([-1, 0, -1, -1, -1])
  })

  it('hides everything below a roll that takes any copy', () => {
    expect(findHidden([{ perks: {} }, { perks: { 1: [1] } }])).toEqual([-1, 0])
  })
})

it('knows a copy of a roll in any order of preference', () => {
  const roll = { perks: { 1: [1, 2], 2: [3] } }
  expect(isSameRoll(roll, { perks: { 2: [3], 1: [2, 1] } })).toBe(true)
  expect(isSameRoll(roll, { perks: { 1: [1], 2: [3] } })).toBe(false)
  expect(isSameRoll({ perks: { 1: [1], 2: [3] } }, roll)).toBe(false)
})

it('describes a roll in words', () => {
  const pick = (label: string, ...names: string[]) => {
    const found = names.map((name) => perk(FATEBRINGER.new, label, name))
    return { [found[0]!.socket]: found.flatMap(({ option }) => option.hashes) }
  }
  expect(
    describeRoll(armory, FATEBRINGER.new, {
      ...pick('Barrel', 'Arrowhead Brake', 'Smallbore', 'Full Bore'),
      ...pick('Trait 2', 'Firefly', 'Frenzy'),
    }),
  ).toBe('Arrowhead Brake, Smallbore or Full Bore, and Firefly or Frenzy')
  expect(describeRoll(armory, FATEBRINGER.new, {})).toBe('Any Fatebringer')
})

describe('placeGroups', () => {
  it('finds the columns again', () => {
    const [barrel, trait] = [
      perk(FATEBRINGER.new, 'Barrel', 'Smallbore'),
      perk(FATEBRINGER.new, 'Trait 2', 'Firefly'),
    ]
    const groups = [trait.option.hashes, [], barrel.option.hashes]
    expect(placeGroups(armory, FATEBRINGER.new, groups)).toEqual({
      [barrel.socket]: barrel.option.hashes,
      [trait.socket]: trait.option.hashes,
    })
  })

  it('uses both columns if a perk exists twice', () => {
    const weapon = armory.catalog.weapons.find(({ hash }) => {
      const traits = armory.columns(hash).filter(({ label }) => label.startsWith('Trait'))
      const names = traits.flatMap(({ options }) => options.map(({ name }) => name))
      return traits.length === 2 && new Set(names).size < names.length
    })!
    const [first, second] = armory
      .columns(weapon.hash)
      .filter(({ label }) => label.startsWith('Trait'))
    const shared = first!.options.find(({ name }) => second!.options.some((o) => o.name === name))!
    const only = first!.options.find(({ name }) => !second!.options.some((o) => o.name === name))!
    const placed = placeGroups(armory, weapon.hash, [shared.hashes, only.hashes])
    expect(placed).toEqual({ [first!.socket]: only.hashes, [second!.socket]: shared.hashes })
  })

  it('keeps perks the weapon does not have', () => {
    expect(placeGroups(armory, FATEBRINGER.new, [[1], [2, 3]])).toEqual({ [-1]: [1], [-2]: [2, 3] })
  })
})

describe('adaptPerks', () => {
  const chosen = (weapon: number, picks: [label: string, name: string][]) =>
    Object.fromEntries(
      picks.map(([label, name]) => {
        const { socket, option } = perk(weapon, label, name)
        return [socket, option.hashes]
      }),
    )

  it('copies a roll to a version with the same perks', () => {
    const perks = chosen(FATEBRINGER.old, [
      ['Barrel', 'Smallbore'],
      ['Trait 2', 'Kill Clip'],
    ])
    expect(adaptPerks(armory, perks, FATEBRINGER.oldTimelost)).toEqual({
      perks,
      dropped: [],
      lost: [],
    })
  })

  it('follows a perk into another column', () => {
    const perks = chosen(FATEBRINGER.old, [
      ['Trait 1', 'Explosive Payload'],
      ['Trait 2', 'Opening Shot'],
    ])
    const { lost, perks: adapted } = adaptPerks(armory, perks, FATEBRINGER.new)
    // Both are in the first trait column of the new version, so only one of them can be kept.
    expect(Object.keys(adapted)).toHaveLength(1)
    expect(lost).toHaveLength(1)
  })

  it('says what is missing instead of matching too much', () => {
    const { socket } = perk(FATEBRINGER.old, 'Trait 2', 'Kill Clip')
    const both = ['Kill Clip', 'Firefly'].flatMap(
      (name) => perk(FATEBRINGER.old, 'Trait 2', name).option.hashes,
    )
    expect(adaptPerks(armory, { [socket]: both }, FATEBRINGER.new)).toEqual({
      perks: chosen(FATEBRINGER.new, [['Trait 2', 'Firefly']]),
      dropped: ['Kill Clip'],
      lost: [],
    })
    const only = chosen(FATEBRINGER.old, [['Trait 2', 'Kill Clip']])
    expect(adaptPerks(armory, only, FATEBRINGER.new)).toEqual({
      perks: {},
      dropped: [],
      lost: ['Kill Clip'],
    })
  })
})

describe('armory', () => {
  it('knows the other versions of a weapon, newest first', () => {
    const versions = armory.versionsOf(FATEBRINGER.old)
    expect(versions.map(({ release }) => release)).toEqual([820, 820, 520])
    expect(armory.versionsOf(1)).toEqual([])
  })

  it('tells apart weapons that look the same', () => {
    expect(armory.distinction(2920548486)).toBe('with Accelerated Assault')
    expect(armory.distinction(739029153)).toBe('without Accelerated Assault')
    expect(armory.distinction(FATEBRINGER.new)).toBeUndefined()
  })

  it('never shows the same perk twice in a column', () => {
    for (const { hash } of armory.catalog.weapons)
      for (const { options } of armory.columns(hash))
        expect(new Set(options.map(({ name }) => name)).size).toBe(options.length)
  })
})
