/** Checks the committed dataset against weapons whose facts were verified by hand. */
import { describe, expect, it } from 'vite-plus/test'

import catalogFile from '../data/catalog.json' with { type: 'json' }
import rollsFile from '../data/rolls.json' with { type: 'json' }
import { type Catalog, PERK_STATUSES, type RollData } from '../src/domain/dataset.ts'
import { previewStats } from '../src/domain/stats.ts'

const catalog = catalogFile as unknown as Catalog
const rolls = rollsFile as unknown as RollData
const weapons = new Map(catalog.weapons.map((weapon) => [weapon.hash, weapon]))

const named = (name: string) => catalog.weapons.filter((weapon) => weapon.name === name)

/** Column label -> perk name -> status. */
function perks(hash: number) {
  return Object.fromEntries(
    rolls.weapons[hash]!.columns.map(([, label, pool]) => [
      label,
      Object.fromEntries(
        rolls.pools[pool]!.map(([plug, status]) => [
          rolls.plugs[plug]!.name,
          PERK_STATUSES[status],
        ]),
      ),
    ]),
  )
}

const shown = (hash: number, chosen: number[][] = [], isEnhanced = false) =>
  Object.fromEntries(
    previewStats(rolls, rolls.weapons[hash]!, chosen, () => isEnhanced).map(({ name, low }) => [
      name,
      low,
    ]),
  )

/** Labels of the columns with perks that this weapon can have as enhanced versions. */
const enhanceable = (hash: number) =>
  rolls.weapons[hash]!.columns.filter(([, , pool]) =>
    rolls.pools[pool]!.some(([, , canEnhance]) => canEnhance),
  ).map(([, label]) => label)

const plugNamed = (name: string) =>
  Object.values(rolls.plugs).find((plug) => plug.name === name && plug.enhanced)!

describe('reference weapons', () => {
  it('Ammit AR2 is craftable and has no shotgun barrel', () => {
    const ammit = weapons.get(2119346509)!
    expect(ammit).toMatchObject({ name: 'Ammit AR2', type: 'Auto Rifle', element: 'Solar' })
    expect(ammit.tags).toContain('craftable')
    expect(perks(ammit.hash).Barrel?.['Full Choke'] ?? 'unlikely').toBe('unlikely')
    expect(shown(ammit.hash)).toMatchObject({ 'Rounds Per Minute': 450, Magazine: 33 })
  })

  it('The Mountaintop exists in several versions', () => {
    const versions = named('The Mountaintop')
    expect(versions.length).toBeGreaterThan(1)
    expect(new Set(versions.map((weapon) => weapon.release)).size).toBeGreaterThan(1)
  })

  it('Fatebringer (Timelost) counts as an Adept', () => {
    const versions = named('Fatebringer (Timelost)')
    expect(versions.map((weapon) => weapon.release)).toEqual(expect.arrayContaining([520, 820]))
    for (const weapon of versions) expect(weapon.tags).toContain('adept')
  })

  it('the two foil pairs of Liminal Vigil keep their own magazine pools', () => {
    const magazines = [1460079227, 2575844666, 3421639790, 1905934655].map(
      (hash) => rolls.weapons[hash]!.columns.find(([, label]) => label === 'Magazine')![2],
    )
    expect(new Set(magazines).size).toBe(2)
  })

  it('Gjallarhorn has one catalyst with a readable effect', () => {
    const { catalyst } = rolls.weapons[1363886209]!
    expect(catalyst).toEqual([2526801077])
    expect(rolls.plugs[2526801077]!.description).toBeTruthy()
  })

  it('Prometheus Lens uses its finished catalyst, not an upgrade step', () => {
    expect(rolls.weapons[19024058]!.catalyst).toEqual([1684153732])
  })

  it('Ergo Sum stuns a champion depending on its intrinsic, and has no fixed element', () => {
    const ergo = weapons.get(1681583613)!
    expect(ergo.champions).toEqual(['Barrier', 'Overload', 'Unstoppable'])
    expect(ergo.element).toBeUndefined()
    expect(rolls.plugs[3034060702]!.champion).toBe('Unstoppable')
    expect(rolls.plugs[461437088]!.champion).toBe('Barrier')
  })

  it.each([
    ['Revision Zero', 'Frenzy Refit'],
    ['Praxic Blade', 'Hyperblade'],
  ])('%s offers its refits as a column', (name, refit) => {
    const [weapon] = named(name)
    expect(perks(weapon!.hash)['Catalyst / Refit']).toHaveProperty(refit)
  })

  it("Luna's Howl includes the airborne bonus of its frame", () => {
    expect(shown(153979396)['Airborne Effectiveness']).toBe(35)
  })

  it('IRONWOOD 03 may really have Full Choke, because it fires pellets', () => {
    for (const weapon of named('IRONWOOD 03'))
      expect(perks(weapon.hash).Barrel?.['Full Choke']).not.toBe('unlikely')
  })

  it('Turncoat came with Monument of Triumph, although its icon carries the mark of Renegades', () => {
    expect(named('Turncoat').map((weapon) => weapon.release)).toEqual([970])
  })

  it("Survivor's Epitaph keeps the magazines it had before Bungie swapped them", () => {
    expect(perks(2152350211).Magazine).toMatchObject({
      'Accurized Rounds': 'older',
      'High-Caliber Rounds': 'random',
      'Drop Mag': 'unlikely',
    })
    expect(perks(4059111040).Magazine!['Accurized Rounds']).toBe('random')
  })

  it('perks that thousands of copies lack do not count as possible', () => {
    expect(perks(4276696962)['Trait 1']!['Feeding Frenzy']).toBe('unlikely') // Python
    expect(perks(768696858).Magazine!['Sticky Grenades']).toBe('unlikely') // Cry Mutiny
  })

  it('no perk of a random column is said to be on every copy', () => {
    const wrong = catalog.weapons
      .filter(({ rarity }) => rarity === 'Legendary')
      .flatMap(({ hash, name }) =>
        rolls.weapons[hash]!.columns.flatMap(([, label, pool]) => {
          const statuses = new Set(rolls.pools[pool]!.map(([, status]) => PERK_STATUSES[status]))
          return statuses.has('random') && statuses.has('always') ? [`${name}: ${label}`] : []
        }),
      )
    // Its origin trait really is in the socket of the stock, and every copy has both.
    expect(wrong).toEqual(['Belisarius-D: Stock', 'Belisarius-D: Stock'])
  })

  it('Hawkmoon does not list the placeholder for random rolls', () => {
    for (const weapon of named('Hawkmoon'))
      expect(Object.keys(perks(weapon.hash)['Trait 1'] ?? perks(weapon.hash).Trait!)).not.toContain(
        'Transformative',
      )
  })
})

describe('enhanced perks', () => {
  it.each([
    ['Bad Omens of 2018', 991314988, undefined, []],
    ['Hawkmoon', 3856705927, undefined, []],
    ['Long Arm of Heresy', 14929251, 'enhance', ['Trait 1', 'Trait 2']],
    [
      'Bad Omens with gear tiers',
      1996201272,
      'tier',
      ['Launcher Barrel', 'Magazine', 'Trait 1', 'Trait 2', 'Origin Trait'],
    ],
    [
      'Ammit AR2',
      2119346509,
      'shape',
      ['Barrel', 'Magazine', 'Trait 1', 'Trait 2', 'Origin Trait'],
    ],
    // Raid Adepts get their traits by enhancing and the rest by reshaping.
    [
      'Fatebringer (Timelost)',
      4219826183,
      'enhance',
      ['Barrel', 'Magazine', 'Trait 1', 'Trait 2', 'Origin Trait'],
    ],
    ['Edge of Action', 2535142413, 'shape', ['Haft', 'Magazine']],
  ])('%s', (_, hash, upgrade, columns) => {
    expect(rolls.weapons[hash]!.upgrade).toBe(upgrade)
    expect(enhanceable(hash)).toEqual(columns)
  })

  it('are named by the tag of a weapon whose copies can be enhanced', () => {
    for (const { hash, tags } of catalog.weapons)
      expect(tags?.includes('enhanceable') ?? false).toBe(
        rolls.weapons[hash]!.upgrade === 'enhance',
      )
    // destiny.report lists 345 and counts the 36 raid Adepts as tiered only. One of the 345 is
    // Marsilion-C.
    const [marsilion] = named('Marsilion-C')
    expect(rolls.weapons[marsilion!.hash]!.upgrade).toBeUndefined()
    expect(
      catalog.weapons.filter(({ tags }) => tags?.includes('enhanceable')).length,
    ).toBeGreaterThanOrEqual(380)
  })

  it('also come with gear tiers, which have a tag of their own', () => {
    const tiered = catalog.weapons.filter(({ tags }) => tags?.includes('tiered'))
    const [martlet, ammit, timelost, heresy, edge] = [
      877384, // drops with a tier
      2119346509, // raised to one after shaping
      4219826183, // the same for raid Adepts
      14929251, // can only be enhanced
      2535142413, // an Exotic that can be shaped
    ].map((hash) => tiered.some((weapon) => weapon.hash === hash))
    expect({ martlet, ammit, timelost, heresy, edge }).toEqual({
      martlet: true,
      ammit: true,
      timelost: true,
      heresy: false,
      edge: false,
    })
    const upgradedByTier = catalog.weapons.filter(
      ({ hash }) => rolls.weapons[hash]!.upgrade === 'tier',
    )
    expect(tiered).toEqual(expect.arrayContaining(upgradedByTier))
    // The same number as on destiny.report.
    expect(tiered.length).toBeGreaterThanOrEqual(749)
  })

  it('have their own text and stats where those differ', () => {
    const quickdraw = plugNamed('Quickdraw')
    expect(quickdraw.stats).toBeUndefined()
    expect(quickdraw.enhanced!.description).toContain('Reload is improved')
    expect(plugNamed('Loss').enhanced).toEqual({ hash: expect.any(Number) })
  })

  it('count with their own stats instead of those of the perk', () => {
    const [arrowhead, payload] = [839105230, 3038247973]
    const [plain, enhanced] = [false, true].map((isEnhanced) =>
      shown(4184168210, [[arrowhead], [payload]], isEnhanced),
    )
    expect(enhanced!['Handling']! - plain!['Handling']!).toBe(2)
    expect(enhanced!['Reload Speed']! - plain!['Reload Speed']!).toBe(5)
    expect(enhanced!['Range']).toBe(plain!['Range'])
  })

  it('no text shows the placeholder for an element symbol', () => {
    const texts = Object.values(rolls.plugs).flatMap((plug) => [
      plug.description,
      plug.enhanced?.description,
    ])
    expect(texts.filter((text) => /\[(Arc|Solar|Void|Stasis|Strand)\]/.test(text ?? ''))).toEqual(
      [],
    )
  })
})

describe('stat preview', () => {
  // Published on light.gg and destinytracker.com, see docs/research/dataset/VALIDATION.md.
  it.each([
    ['Ammit AR2', 2119346509, [3250034553, 3230963543], [61, 45, 46, 38], [71, 50, 46, 53]],
    ['Funnelweb', 3341893443, [1467527085, 3230963543], [39, 44, 70, 31], [49, 49, 60, 46]],
    ['Hawkmoon', 3856705927, [4090651448, 3326204863], [52, 63, 71, 59], [57, 73, 81, 59]],
  ])('matches published numbers for %s', (_, hash, chosen, before, after) => {
    const four = (stats: Record<string, number>) =>
      ['Range', 'Stability', 'Handling', 'Reload Speed'].map((name) => stats[name])
    expect(four(shown(hash))).toEqual(before)
    expect(
      four(
        shown(
          hash,
          chosen.map((plug) => [plug]),
        ),
      ),
    ).toEqual(after)
  })

  it('gives a range when a column has alternatives', () => {
    const range = (chosen: number[][]) =>
      previewStats(rolls, rolls.weapons[2119346509]!, chosen).find(({ name }) => name === 'Range')
    // Hammer-Forged Rifling or Corkscrew Rifling
    expect(range([[3250034553, 4090651448]])).toMatchObject({ base: 61, low: 66, high: 71 })
  })
})
