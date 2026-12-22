import type { PerkColumn } from './armory.ts'
import type { CatalogWeapon, PerkStatus, WeaponTag } from './dataset.ts'
import { RELEASES } from './releases.ts'

/** Perks that do not simply drop at random: a word for the grid and a sentence for the details. */
export const STATUS_LABELS: Record<PerkStatus, [word: string, sentence: string] | undefined> = {
  random: undefined,
  always: ['Always there', 'Every copy of this weapon has it.'],
  craftable: ['Crafted only', 'Only on copies you craft or reshape.'],
  older: ['Older copies', 'Only seen on older copies. New drops may not have it.'],
  unlikely: ['Unlikely', 'The game lists it, but nobody has been seen with it on this weapon.'],
}

/** If all perks of a column have the same status, it is enough to say it once. */
export function sharedStatus({ options }: PerkColumn): string | undefined {
  const [first] = options
  const same = options.every(({ status }) => status === first?.status)
  return same && first ? STATUS_LABELS[first.status]?.[0] : undefined
}

export const TAG_LABELS: Record<WeaponTag, string> = {
  craftable: 'Craftable',
  reshapeable: 'Can be enhanced',
  adept: 'Adept',
  holofoil: 'Holofoil',
}

export const releaseName = (release: number) => RELEASES[release]?.name ?? `Update ${release}`

/** "Seraph" is what players say for "Season of the Seraph". */
export const shortReleaseName = (release: number) =>
  releaseName(release).replace(/^Season of (the )?/, '')

/** "Void hand cannon". Kinetic is left out where the slot already says it. */
export const kindOf = ({ element, type }: CatalogWeapon) =>
  [element, type.toLowerCase()].filter(Boolean).join(' ')

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString('en')} ${count === 1 ? one : many}`
