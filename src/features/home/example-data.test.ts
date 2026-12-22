import { expect, it } from 'vite-plus/test'

import { armory } from '../../domain/test-armory.ts'
import { EXAMPLE, EXAMPLE_COLUMNS, EXAMPLE_ROLL } from './example-data.ts'

it('shows a weapon as it is in the game', () => {
  const weapon = armory.weapon(EXAMPLE.hash)!
  expect(EXAMPLE).toMatchObject({ name: weapon.name, icon: weapon.icon, rarity: weapon.rarity })
  expect(EXAMPLE.watermark).toBe(armory.catalog.watermarks[weapon.watermark!])

  const columns = armory.columns(EXAMPLE.hash)
  for (const { socket, label, options } of EXAMPLE_COLUMNS) {
    const real = columns.find((column) => column.socket === socket)!
    expect(real.label).toBe(label)
    for (const { hashes, name, status, plug } of options) {
      const same = real.options.find((option) => option.name === name)
      expect(same).toMatchObject({ hashes, status, plug: { icon: plug.icon } })
    }
    const known = options.flatMap(({ hashes }) => hashes)
    expect(known).toEqual(expect.arrayContaining(EXAMPLE_ROLL[socket] ?? []))
  }
})
