/**
 * Facts the manifest does not contain or gets wrong. Each entry was checked by hand; see
 * `docs/workarounds.md`. The build fails when an entry no longer matches a weapon.
 */

/**
 * Festival of the Lost weapons share one release tag across all years.
 * From DIM's d2-additional-info (MIT), except 528834068, whose collectible dates it to 2019.
 */
export const FESTIVAL_RELEASE: Record<number, number> = {
  3829285960: 400, // Horror Story
  177568179: 720, // Horror Story
  413901114: 720, // Acosmic
  425681240: 810, // Acosmic
  528834068: 460, // BrayTech Werewolf
  2869466318: 620, // BrayTech Werewolf
  3558681245: 810, // BrayTech Werewolf
  2261046232: 530, // Jurassic Green
  2603335652: 620, // Jurassic Green
  3103255595: 720, // Jurassic Green
  689294985: 810, // Jurassic Green
  1280894514: 620, // Mechabre
  3871226707: 720, // Mechabre
  2477980485: 810, // Mechabre
  3649985571: 810, // Arcane Embrace
  3325463374: 400, // Thunderlord
}

/** Event weapons whose icon carries the season's mark instead of the event's. */
export const EVENT: Record<number, string> = {
  66875353: 'The Dawning', // Avalanche
  1030895163: 'The Dawning', // Glacioclasm
  1506719573: 'The Dawning', // Cold Front
  4203034886: 'The Dawning', // Zephyr
  2084878005: 'Guardian Games', // Heir Apparent
}

/** Bungie's own source text names the wrong activity; the collection shows the right one. */
export const SOURCE: Record<number, string> = {
  2721249463: 'Source: Last Wish raid.', // Tyranny of Heaven, says Garden of Salvation
  3462679024: 'Source: Sundered Doctrine', // Unsworn, says Guardian Games 2025
}

/**
 * Bungie gives Salvation's Grip two contradicting champion types, so it is shown without one.
 */
export const CONFLICTING_CHAMPION = new Set([370712896])

/** Base and enhanced perks that share a pool but cannot be paired by name and rarity alone. */
export const ENHANCED: Record<number, number> = {
  205890336: 320071920, // Pulse Monitor, one of two pairs with this name
  972757866: 1685378950, // Pulse Monitor, the other one
  1716000303: 2406549743, // Concussion Grenades, both basic
  4134353779: 3678323611, // Drop Mag, both basic
}

/**
 * Perks of real copies that the evidence cannot trace to one version of a weapon. Bungie swapped
 * the magazines of this Survivor's Epitaph between June and October 2026. Copies from before have
 * those of its twin 4059111040.
 */
export const SEEN: Record<number, string[]> = {
  2152350211: ['Accurized Rounds', 'Tactical Mag', 'Steady Rounds'],
}

/** Stand-ins shown in Collections for "this copy rolls at random". No real copy has them. */
export const PLACEHOLDER_PERKS = new Set([712324018]) // Transformative
