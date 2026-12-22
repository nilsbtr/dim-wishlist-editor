/** The files of a published wishlist. Their names are part of its link and must never change. */
export const DIM_FILE = 'dim-wishlist.txt'
export const BACKUP_FILE = 'wishlist-backup.json'

/** GitHub does not serve larger files of a Gist. */
export const MAX_BYTES = 10_000_000

export type Problem =
  /** The user has to sign in, for the first time or again. */
  | 'signed-out'
  /** The Gist was deleted or belongs to another account. */
  | 'missing'
  | 'too-large'
  | 'failed'

/** Where a wishlist is published. */
export interface Publication {
  gist: string
  /** The link for DIM. It always leads to the newest version. */
  url: string
  /** The Gist's page on GitHub. */
  page: string
}
