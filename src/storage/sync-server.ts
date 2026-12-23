/**
 * The address of the sync server, such as https://sync.example.workers.dev. Without it the app
 * works, but wishlists cannot be shared.
 */
export const SYNC_URL = (import.meta.env.VITE_SYNC_URL as string | undefined) || undefined
