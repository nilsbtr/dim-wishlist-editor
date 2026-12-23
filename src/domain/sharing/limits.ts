/**
 * Goes up whenever an app and a sync server from different days could misunderstand each other.
 */
export const PROTOCOL = 1

/** In characters, unless it says otherwise. */
export const LIMITS = {
  name: 200,
  description: 5000,
  usage: 200,
  notes: 10_000,
  /** What somebody calls themselves. */
  person: 40,
  /** The rolls of one weapon. */
  sheet: 500_000,
  /** All rolls of a wishlist. */
  list: 3_000_000,
  /** What goes into one message, if it can be split. */
  portion: 200_000,
  message: 1_000_000,
  /** Browsers that have the same wishlist open at once. */
  people: 50,
}

export const sizeOf = (value: unknown) => JSON.stringify(value).length
