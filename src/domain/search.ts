import { longFormsOf } from './aliases.ts'
import type { Armory } from './armory.ts'
import { type CatalogWeapon, PERK_STATUSES } from './dataset.ts'
import { releaseName } from './labels.ts'
import { Spelling } from './spelling.ts'
import { rateOfFire } from './stats.ts'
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
  /** The same, for each perk the text asks for. */
  asked: number[][]
}

export interface SearchOptions {
  filters?: WeaponFilters
  /** Also finds perks that were never confirmed on a weapon. */
  unlikely?: boolean
}

/** What one part of the search text stands for. */
interface Term {
  words: string[]
  /** By name, type, frame and the like. */
  weapons: Set<number>
  /** By where they come from. */
  places: Set<number>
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

/** What a search is most likely about comes first. */
const RANKS = [
  'start of the name',
  'name',
  'short form',
  'type',
  'perk',
  'place',
  'part of a perk',
] as const

/** Whether every word starts some word of the text, itself or in its long form. */
const matches = (query: string[], text: string[]) =>
  query.every(
    (word) =>
      matchesWords([word], text) ||
      longFormsOf(word).some((form) => matchesWords(toWords(form), text)),
  )

/** Source texts are sentences. Their names are what somebody would search for. */
const NAMES = /\b(?:\p{Lu}[\p{L}'’]+|\d+|raid|dungeon|of|the|and|in|to)\b/gu
const NOISE = new Set(
  'source complete earn earned exploring open purchase acquired found reach activities'.split(' '),
)
const placesOf = ({ source = '', event = '', release }: CatalogWeapon) =>
  [...source.matchAll(NAMES).map(([name]) => name), event, releaseName(release)]
    .flatMap(toWords)
    .filter((word) => !NOISE.has(word))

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
 * weapons that can have both at once. The plus is optional as long as it is clear without. It also
 * knows where weapons come from, `vault of glass`, and what players call them, `140 hc`.
 */
export class WeaponSearch {
  readonly #armory: Armory
  readonly #weapons: {
    weapon: CatalogWeapon
    name: string[]
    text: string[]
    places: string[]
  }[]
  readonly #perks: { hash: number; words: string[] }[]
  readonly #spelling: Spelling

  constructor(armory: Armory) {
    this.#armory = armory
    this.#weapons = armory.catalog.weapons.map((weapon) => {
      const { name, type, frame, element, rarity, ammo } = weapon
      const { hash, tags = [] } = weapon
      const rate = rateOfFire(armory.data, armory.data.weapons[hash]!)
      const text = toWords([name, type, frame, element, rarity, ammo, rate, ...tags].join(' '))
      return { weapon, name: toWords(name), text, places: [...text, ...placesOf(weapon)] }
    })
    const used = new Set(armory.data.pools.flatMap((pool) => pool.map(([hash]) => hash)))
    this.#perks = [...used].map((hash) => ({ hash, words: toWords(armory.plug(hash)!.name) }))
    this.#spelling = new Spelling(
      [...this.#weapons.flatMap(({ places }) => places), ...this.#perks.flatMap((p) => p.words)],
      (word) => longFormsOf(word).length > 0,
    )
  }

  /** What was probably meant, if nothing on any weapon is called like this. */
  correct(text: string) {
    return this.#spelling.correct(text)
  }

  #term(words: string[]): Term {
    const long = words.join('').length >= MIN_PERK_LETTERS
    const names = [words, ...(words.length === 1 ? longFormsOf(words[0]!).map(toWords) : [])].map(
      (name) => name.join(' '),
    )
    const exact = this.#perks.filter((perk) => names.includes(perk.words.join(' ')))
    const perks = long ? this.#perks.filter((perk) => matchesWords(words, perk.words)) : []
    const hashes = (key: 'text' | 'places') =>
      new Set(
        this.#weapons
          .filter((entry) => matches(words, entry[key]))
          .map(({ weapon }) => weapon.hash),
      )
    return {
      words,
      weapons: hashes('text'),
      places: hashes('places'),
      perks: new Set([...perks, ...exact].map(({ hash }) => hash)),
      exact: new Set(exact.map(({ hash }) => hash)),
    }
  }

  #terms(text: string): Term[] {
    const isKnown = ({ weapons, places, perks }: Term) =>
      weapons.size + places.size + perks.size > 0
    return text.split('+').flatMap((part) => {
      const words = toWords(part)
      if (words.length === 0) return []
      const whole = this.#term(words)
      if (isKnown(whole) || words.length > MAX_WORDS) return whole
      // The same few groups come back in many of the splits.
      const known = new Map<string, Term>()
      const termOf = (group: string[]) => {
        const key = group.join(' ')
        const term = known.get(key) ?? this.#term(group)
        known.set(key, term)
        return term
      }
      for (const groups of splits(words)) {
        const terms = groups.map(termOf)
        if (terms.every(isKnown)) return terms
      }
      return whole
    })
  }

  /**
   * For each term the perks that fulfil it, in different columns, or undefined if that is
   * impossible.
   */
  #matchPerks(weapon: number, terms: Term[], unlikely: boolean): number[][] | undefined {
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
    return fits(0, [])
      ? found.map((columnsOfTerm) => [...new Set(columnsOfTerm.flat())])
      : undefined
  }

  /** Perks of one weapon that the search text asks for, also if the weapon matched by name. */
  perksIn(weapon: number, text: string): number[] {
    const wanted = new Set(this.#terms(text).flatMap(({ perks }) => [...perks]))
    return this.#armory
      .columns(weapon)
      .flatMap(({ options }) => options.flatMap(({ hashes }) => hashes))
      .filter((hash) => wanted.has(hash))
  }

  /** The best matches first, then the newest. */
  find(text: string, { filters = {}, unlikely = false }: SearchOptions = {}) {
    const terms = this.#terms(text)
    const query = terms.flatMap(({ words }) => words)
    const hits: (WeaponHit & { rank: number })[] = []

    for (const { weapon, name, text: words } of this.#weapons) {
      if (!passes(weapon, filters)) continue
      const { hash } = weapon
      const open = terms.filter(({ weapons }) => !weapons.has(hash))
      // A perk is what players mean more often than a place with the same name.
      const rest = open.filter(({ places }) => !places.has(hash))
      const asPerks = this.#matchPerks(hash, open, unlikely)
      const asked = asPerks ?? this.#matchPerks(hash, rest, unlikely)
      if (!asked) continue
      const rankOf = (): (typeof RANKS)[number] => {
        if (!asPerks) return 'place'
        if (open.length > 0)
          return open.every(({ exact }, index) => asked[index]!.some((perk) => exact.has(perk)))
            ? 'perk'
            : 'part of a perk'
        if (query.length > 0 && matchesWords(query, name))
          return name[0]!.startsWith(query[0]!) ? 'start of the name' : 'name'
        return matchesWords(query, words) ? 'type' : 'short form'
      }
      hits.push({
        weapon,
        perks: [...new Set(asked.flat())],
        asked,
        rank: RANKS.indexOf(rankOf()),
      })
    }

    return hits
      .toSorted(
        (a, b) =>
          a.rank - b.rank ||
          b.weapon.release - a.weapon.release ||
          a.weapon.name.localeCompare(b.weapon.name, 'en'),
      )
      .map(({ weapon, perks, asked }): WeaponHit => ({ weapon, perks, asked }))
  }
}
