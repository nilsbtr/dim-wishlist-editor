/**
 * Whoever shared the wishlist can also end that. The first link lets others edit it, and with the
 * second one nobody can change anything.
 */
export const ROLES = ['owner', 'edit', 'view'] as const
export type Role = (typeof ROLES)[number]

/** Without a role the wishlist is not shared, so it is the own one. */
export const mayEdit = (role: Role | undefined) => role !== 'view'
