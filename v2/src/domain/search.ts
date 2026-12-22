import type { Armory } from './armory.ts'
import { type CatalogWeapon, PERK_STATUSES } from './dataset.ts'
import { matchesWords, toWords } from './text.ts'

/** Within one filter any value may match, different filters must all match. */
export type FilterKey =
  | 'type'
  | 'rarity'
  | 'element'
  | 'slot'
  | 'ammo'
  | 'frame'
  | 'champions'
  | 'tags'
  | 'event'
  | 'release'
export type WeaponFilters = Partial<Record<FilterKey, (string | number)[]>>

export interface WeaponHit {
  weapon: CatalogWeapon
  /** Perks that made this weapon a match, empty if its name or type did. */
  perks: number[]
}

export interface SearchOptions {
  filters?: WeaponFilters
  /** Also finds perks that were never confirmed on a weapon. */
  unlikely?: boolean
  sort?: 'newest' | 'name'
}

/** What one part of the search text stands for. */
interface Term {
  words: string[]
  weapons: Set<number>
  perks: Set<number>
  /** Perks with exactly this name. */
  exact: Set<number>
}

const UNLIKELY = PERK_STATUSES.indexOf('unlikely')
/** Shorter words match nearly every weapon through some perk. */
const MIN_PERK_LETTERS = 3
const MAX_WORDS = 8

export const filterValues = (weapon: CatalogWeapon, key: FilterKey): (string | number)[] => {
  const value = weapon[key]
  return value === undefined ? [] : Array.isArray(value) ? value : [value]
}

const passes = (weapon: CatalogWeapon, filters: WeaponFilters) =>
  Object.entries(filters).every(
    ([key, wanted]) =>
      wanted.length === 0 ||
      filterValues(weapon, key as FilterKey).some((value) => wanted.includes(value)),
  )

/** Name first, then type or frame, then exact perk names, then parts of perk names. */
function rankOf(query: string[], name: string[], perkTerms: Term[], perks: number[]) {
  if (perkTerms.length > 0)
    return perkTerms.every(({ exact }) => perks.some((perk) => exact.has(perk))) ? 3 : 4
  if (query.length === 0 || !matchesWords(query, name)) return 2
  return name[0]!.startsWith(query[0]!) ? 0 : 1
}

/** All ways to cut the words into consecutive groups, fewest groups first. */
function splits(words: string[]): string[][][] {
  if (words.length === 0) return [[]]
  return words
    .flatMap((_, index) =>
      splits(words.slice(index + 1)).map((rest) => [words.slice(0, index + 1), ...rest]),
    )
    .toSorted((a, b) => a.length - b.length)
}

/**
 * One search box for names, types and perks.
 *
 * `fatebringer`, `void hand cannon` and `kill clip` work as expected. `outlaw + kill clip` finds
 * weapons that can have both at once. The plus is optional as long as it is clear without.
 */
export class WeaponSearch {
  readonly #armory: Armory
  readonly #weapons: { weapon: CatalogWeapon; name: string[]; text: string[] }[]
  readonly #perks: { hash: number; words: string[] }[]

  constructor(armory: Armory) {
    this.#armory = armory
    this.#weapons = armory.catalog.weapons.map((weapon) => {
      const { name, type, frame, element, rarity, ammo } = weapon
      const text = toWords([name, type, frame, element, rarity, ammo].join(' '))
      return { weapon, name: toWords(name), text }
    })
    const used = new Set(armory.data.pools.flatMap((pool) => pool.map(([hash]) => hash)))
    this.#perks = [...used].map((hash) => ({ hash, words: toWords(armory.plug(hash)!.name) }))
  }

  #term(words: string[]): Term {
    const long = words.join('').length >= MIN_PERK_LETTERS
    const weapons = this.#weapons.filter(({ text }) => matchesWords(words, text))
    const perks = long ? this.#perks.filter((perk) => matchesWords(words, perk.words)) : []
    return {
      words,
      weapons: new Set(weapons.map(({ weapon }) => weapon.hash)),
      perks: new Set(perks.map(({ hash }) => hash)),
      exact: new Set(
        perks.filter((perk) => perk.words.join() === words.join()).map(({ hash }) => hash),
      ),
    }
  }

  #terms(text: string): Term[] {
    return text.split('+').flatMap((part) => {
      const words = toWords(part)
      if (words.length === 0) return []
      const whole = this.#term(words)
      if (whole.weapons.size + whole.perks.size > 0 || words.length > MAX_WORDS) return whole
      for (const groups of splits(words)) {
        const terms = groups.map((group) => this.#term(group))
        if (terms.every(({ weapons, perks }) => weapons.size + perks.size > 0)) return terms
      }
      return whole
    })
  }

  /** The perks that fulfil the terms in different columns, or undefined if that is impossible. */
  #matchPerks(weapon: number, terms: Term[], unlikely: boolean): number[] | undefined {
    const { pools, weapons } = this.#armory.data
    const columns = (weapons[weapon]?.columns ?? []).map(([, , pool]) => pools[pool]!)
    const found = terms.map(({ perks }) =>
      columns.map((pool) =>
        pool
          .filter(([hash, status]) => perks.has(hash) && (unlikely || status !== UNLIKELY))
          .map(([hash]) => hash),
      ),
    )
    const fits = (index: number, taken: number[]): boolean =>
      index === terms.length ||
      columns.some(
        (_, column) =>
          found[index]![column]!.length > 0 &&
          !taken.includes(column) &&
          fits(index + 1, [...taken, column]),
      )
    return fits(0, []) ? [...new Set(found.flat(2))] : undefined
  }

  /** Perks of one weapon that the search text asks for, also if the weapon matched by name. */
  perksIn(weapon: number, text: string): number[] {
    const wanted = new Set(this.#terms(text).flatMap(({ perks }) => [...perks]))
    return this.#armory
      .columns(weapon)
      .flatMap(({ options }) => options.flatMap(({ hashes }) => hashes))
      .filter((hash) => wanted.has(hash))
  }

  find(text: string, { filters = {}, unlikely = false, sort = 'newest' }: SearchOptions = {}) {
    const terms = this.#terms(text)
    const query = terms.flatMap(({ words }) => words)
    const hits: (WeaponHit & { rank: number })[] = []

    for (const { weapon, name } of this.#weapons) {
      if (!passes(weapon, filters)) continue
      const open = terms.filter(({ weapons }) => !weapons.has(weapon.hash))
      const perks = this.#matchPerks(weapon.hash, open, unlikely)
      if (!perks) continue
      hits.push({ weapon, perks, rank: rankOf(query, name, open, perks) })
    }

    const byName = (a: WeaponHit, b: WeaponHit) => a.weapon.name.localeCompare(b.weapon.name, 'en')
    const byRelease = (a: WeaponHit, b: WeaponHit) => b.weapon.release - a.weapon.release
    const [first, second] = sort === 'name' ? [byName, byRelease] : [byRelease, byName]
    return hits
      .toSorted((a, b) => a.rank - b.rank || first(a, b) || second(a, b))
      .map(({ weapon, perks }): WeaponHit => ({ weapon, perks }))
  }
}
