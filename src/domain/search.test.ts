import { describe, expect, it } from 'vite-plus/test'

import { WeaponSearch } from './search.ts'
import { armory } from './test-armory.ts'

const search = new WeaponSearch(armory)
const names = (query: string, options = {}) =>
  search.find(query, options).map(({ weapon }) => weapon.name)

/** The names of every perk a weapon can have, by column. */
const columnsOf = (weapon: number) =>
  armory
    .columns(weapon)
    .map(({ options }) => options.filter((o) => o.status !== 'unlikely').map(({ name }) => name))

describe('text', () => {
  it('lists every weapon without a query, newest first', () => {
    const hits = search.find('')
    expect(hits).toHaveLength(armory.catalog.weapons.length)
    const releases = hits.map(({ weapon }) => weapon.release)
    expect(releases).toEqual(releases.toSorted((a, b) => b - a))
  })

  it('finds names without apostrophes, accents or full words', () => {
    expect(names('lunas howl')).toContain("Luna's Howl")
    expect(names('fateb')[0]).toMatch(/^Fatebringer/)
    expect(names('timelost fate')).toEqual(['Fatebringer (Timelost)', 'Fatebringer (Timelost)'])
  })

  it('finds a type together with an element', () => {
    const hits = search.find('void hand cannon')
    expect(hits.length).toBeGreaterThan(20)
    for (const { weapon } of hits)
      expect([weapon.element, weapon.type]).toEqual(['Void', 'Hand Cannon'])
  })

  it('copes with names that contain a plus or a comma', () => {
    expect(names('Cerberus+1')).toEqual(['Cerberus+1'])
    expect(names('First In, Last Out')[0]).toBe('First In, Last Out')
  })

  it('returns nothing for nonsense', () => {
    expect(names('qwertz')).toEqual([])
    expect(names('+ + ')).toHaveLength(armory.catalog.weapons.length)
  })
})

describe('perks', () => {
  it('needs both perks in different columns', () => {
    const hits = search.find('Reconstruction + Bait and Switch')
    expect(hits.length).toBeGreaterThan(5)
    const expected = armory.catalog.weapons.filter(({ hash }) => {
      const columns = columnsOf(hash)
      return columns.some(
        (a, index) =>
          a.includes('Reconstruction') &&
          columns.some((b, other) => other !== index && b.includes('Bait and Switch')),
      )
    })
    expect(new Set(hits.map(({ weapon }) => weapon.hash))).toEqual(
      new Set(expected.map(({ hash }) => hash)),
    )
  })

  it('finds two perks without a plus and says which perks matched', () => {
    const [hit] = search.find('outlaw kill clip')
    expect(hit!.perks.map((perk) => armory.plug(perk)!.name).toSorted()).toEqual([
      'Kill Clip',
      'Outlaw',
    ])
    expect(names('outlaw kill clip')).toEqual(names('Kill Clip + Outlaw'))
  })

  it('combines type and perk', () => {
    const hits = search.find('hand cannon explosive payload')
    expect(hits.length).toBeGreaterThan(20)
    for (const { weapon } of hits) {
      expect(weapon.type).toBe('Hand Cannon')
      expect(columnsOf(weapon.hash).flat()).toContain('Explosive Payload')
    }
  })

  it('leaves out unlikely perks unless asked', () => {
    const query = 'shotgun full choke'
    const all = search.find(query, { unlikely: true })
    const likely = search.find(query)
    expect(likely.length).toBeLessThan(all.length)
    for (const { weapon } of likely) expect(columnsOf(weapon.hash).flat()).toContain('Full Choke')
  })
})

describe('the words of players', () => {
  it('knows short forms, places and rates of fire', () => {
    const vault = search.find('vog hc')
    expect(vault.length).toBeGreaterThan(0)
    for (const { weapon } of vault) expect(weapon.name).toMatch(/Fatebringer/)
    const fast = search.find('140 hc')
    expect(fast.length).toBeGreaterThan(20)
    for (const { weapon } of fast) expect(weapon.type).toBe('Hand Cannon')
    expect(names('dungeon sniper').length).toBeGreaterThan(0)
  })

  it('takes a short form for a perk and tells which perks were asked for', () => {
    const [hit] = search.find('outlaw kc')
    expect(hit!.asked).toHaveLength(2)
    const asked = hit!.asked.map((hashes) => armory.plug(hashes[0]!)!.name)
    expect(asked.toSorted()).toEqual(['Kill Clip', 'Outlaw'])
    expect(search.find('void hc')[0]!.asked).toEqual([])
  })

  it('corrects only what finds nothing', () => {
    expect(search.correct('fatebrnger')).toBe('fatebringer')
    expect(search.correct('explosve payload')).toBe('explosive payload')
    for (const { name } of armory.catalog.weapons)
      expect(search.correct(name), name).toBeUndefined()
  })
})

it('combines filters with "and", values within one with "or"', () => {
  const hits = search.find('', {
    filters: { element: ['Arc', 'Void'], tags: ['craftable'], frame: [] },
  })
  expect(hits.length).toBeGreaterThan(10)
  for (const { weapon } of hits) {
    expect(['Arc', 'Void']).toContain(weapon.element)
    expect(weapon.tags).toContain('craftable')
  }
})

it('answers fast enough to search while typing', () => {
  for (const query of ['', 'a', 'kill', 'outlaw kill clip', 'one two three four five six seven']) {
    // The best of three, because other programs can slow a single run down.
    const times = [1, 2, 3].map(() => {
      const start = performance.now()
      search.find(query)
      return performance.now() - start
    })
    expect(Math.min(...times), query).toBeLessThan(150)
  }
})
