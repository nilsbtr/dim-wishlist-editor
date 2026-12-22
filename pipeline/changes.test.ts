import { expect, it } from 'vite-plus/test'

import type { CatalogWeapon } from '../src/domain/dataset.ts'
import { type Dataset, describeChanges } from './changes.ts'

const weapon = (hash: number, name: string): CatalogWeapon => ({
  hash,
  name,
  type: 'Hand Cannon',
  rarity: 'Legendary',
  element: 'Kinetic',
  slot: 'Kinetic',
  ammo: 'Primary',
  frame: 'Adaptive Frame',
  release: 520,
  icon: '/icon.jpg',
})

const dataset = (weapons: CatalogWeapon[], pool: [number, number][]): Dataset => ({
  catalog: { version: '1', watermarks: [], weapons },
  rolls: {
    version: '1',
    stats: {},
    statGroups: {},
    plugs: { 1: { name: 'Frenzy' }, 2: { name: 'Outlaw' } },
    pools: [pool],
    masterworks: [],
    weapons: Object.fromEntries(
      weapons.map(({ hash }) => [
        hash,
        { frame: 1, statGroup: 0, stats: [], columns: [[3, 'Trait 1', 0]] },
      ]),
    ),
  },
})

it('stays silent when nothing visible changed', () => {
  const before = dataset([weapon(1, 'Fatebringer')], [[1, 0]])
  const after = dataset([{ ...weapon(1, 'Fatebringer'), icon: '/new.jpg' }], [[1, 0]])
  expect(describeChanges(before, { ...after, catalog: { ...after.catalog, version: '2' } })).toBe(
    '',
  )
})

it('names new weapons, changed pools and changed statuses', () => {
  const before = dataset([weapon(1, 'Fatebringer')], [[1, 0]])
  const after = dataset(
    [weapon(1, 'Fatebringer'), weapon(2, 'Hawkmoon')],
    [
      [1, 3],
      [2, 0],
    ],
  )
  const text = describeChanges(before, after)
  expect(text).toContain('## New weapons (1)\n\n- **Hawkmoon** (Season of the Splicer, `2`)')
  expect(text).toContain('added Trait 1: Outlaw')
  expect(text).toContain('Trait 1: Frenzy is now "older" instead of "random"')
})
