import type { Armory } from '../../domain/armory.ts'
import { hasPicked, rollFor } from '../../domain/roll-filter.ts'
import type { WeaponHit, WeaponSearch } from '../../domain/search.ts'
import type { Roll } from '../../storage/db.ts'
import type { Sheets } from '../../storage/session.ts'
import { OWN_SORT_KEYS, sortHits, type SortKey } from './order.ts'
import { type BrowserSearch, filtersOf } from './search-params.ts'

/** A weapon of the wishlist that matches. */
export interface OwnHit extends WeaponHit {
  rolls: Roll[]
  /** The roll that stands for the weapon, because it fits the filters and has the perks. */
  shown: Roll
  /** The search asks for perks and `shown` has them. Otherwise the weapon only could have them. */
  isPicked: boolean
}

export interface Sorting {
  key: SortKey | undefined
  reversed: boolean
}

interface Sources {
  armory: Armory
  search: WeaponSearch
  sheets: Sheets
}

/** Which rolls the player looks for. Only the wishlist itself has any. */
export const kindsOf = ({ mine, roll }: BrowserSearch) => (mine ? (roll ?? []) : [])

/** The order of the table. The wishlist does not show every column that the whole game has. */
export function sortingOf({ mine, sort, reversed }: BrowserSearch): Sorting {
  const isShown = sort && (!mine || OWN_SORT_KEYS.includes(sort))
  return { key: isShown ? sort : undefined, reversed: isShown === true && reversed === true }
}

/**
 * Everything the table shows for an address. The page of a weapon asks for the same, so it can step
 * through the weapons in the same order.
 */
export function resultsFor({ armory, search, sheets }: Sources, params: BrowserSearch) {
  const { mine = false, picked = false, q = '' } = params
  const { key, reversed } = sortingOf(params)
  const kinds = kindsOf(params)
  const corrected = search.correct(q)
  const text = corrected ?? q
  const found = search.find(text, { filters: filtersOf(params) })
  const own = found.flatMap((hit): OwnHit[] => {
    const rolls = sheets.get(hit.weapon.hash)
    const shown = rolls && rollFor(armory, hit.weapon.hash, rolls, kinds, hit.asked)
    return shown ? [{ ...hit, rolls, shown, isPicked: hasPicked(shown, hit.asked) }] : []
  })
  const withPicks = own.filter(({ isPicked }) => isPicked)
  /** What a roll asks for comes before what a weapon could have. */
  const ranked = [...withPicks, ...own.filter(({ isPicked }) => !isPicked)]
  /** Whether it makes a difference if a weapon can have a perk or a roll asks for it. */
  const asksForPerks = own.some(({ asked }) => asked.length > 0)
  const inView: WeaponHit[] = !mine ? found : picked && asksForPerks ? withPicks : ranked
  // Without a search there is no best match, so names are easiest to find.
  const order = key ?? (mine && text.trim() === '' ? 'name' : undefined)
  return {
    /** What was searched for instead, if the text has a slip. */
    corrected,
    found,
    own,
    withPicks,
    asksForPerks,
    hits: order ? sortHits(inView, order, reversed, sheets) : inView,
  }
}
