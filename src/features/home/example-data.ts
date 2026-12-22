import type { PerkColumn, PerkOption } from '../../domain/armory.ts'
import type { Perks } from '../../domain/roll.ts'

/*
 * A real weapon for the home page, written down here so that the page does not wait for the weapon
 * data. `example-data.test.ts` compares it with that data.
 */

const ICONS = '/common/destiny2_content/icons'

export const EXAMPLE = {
  hash: 4184168210,
  name: 'Fatebringer',
  icon: `${ICONS}/7741689cbc1102aa9fc742b33a106f19.jpg`,
  watermark: `${ICONS}/0ac354c1c326441716ddb15d2c158c59.png`,
  rarity: 'Legendary',
} as const

const column = (socket: number, label: string, options: PerkOption[]): PerkColumn => ({
  socket,
  label,
  options,
})
const perk = (hash: number, name: string, icon: string): PerkOption => ({
  hashes: [hash],
  name,
  status: 'random',
  enhanceable: false,
  plug: { name, icon: `${ICONS}/${icon}.png` },
})

/** A few of its perks in three of its columns. */
export const EXAMPLE_COLUMNS = [
  column(1, 'Barrel', [
    perk(839105230, 'Arrowhead Brake', '8f7fb54687aa52a9c2595d90ce9c9417'),
    perk(4090651448, 'Corkscrew Rifling', '7730e1732ed7ef91afce50277639c493'),
    perk(1467527085, 'Extended Barrel', 'd9e5e8fa07a84c29252b78b0e7b3106d'),
    perk(3250034553, 'Hammer-Forged Rifling', '2b9eb6d4489cffc18c10223279198bcc'),
    perk(1482024992, 'Smallbore', '7d1bb6a623f14959a47156ee71acfc3a'),
  ]),
  column(3, 'Trait 1', [
    perk(3038247973, 'Explosive Payload', '31f02e5f3bae68ecdfdd3f899cf931c7'),
    perk(3891536761, 'Kinetic Tremors', '300c343e6c33651a74d8a3fe81536146'),
    perk(1774574192, 'Osmosis', '22ca6e872824561b12e91517e1bde608'),
    perk(47981717, 'Opening Shot', '276e8ce23910c6ee2a6b88b076a2004c'),
    perk(3418782618, 'Rewind Rounds', 'a201fd61905b802867b677cf927e6e04'),
  ]),
  column(4, 'Trait 2', [
    perk(3824105627, 'Firefly', '629e225e6f8214326bc1eb0a911a6f6d'),
    perk(4104185692, 'Frenzy', '23e06f4ced1b3e6476f342978ff5bb37'),
    perk(4049631843, 'One for All', 'b1bce269c3cd21393131b4f5cffae692'),
    perk(555281244, 'Precision Instrument', 'e6a4ebc1a8a73e4c7fcfc21c69000ce2'),
    perk(1546142478, 'Binary Orbit', '1efa3bc1f9622f08f7d2461f2fb080f9'),
  ]),
]

/** The roll the page starts with. */
export const EXAMPLE_ROLL: Perks = { 3: [3038247973, 3891536761], 4: [3824105627] }
