import { queryOptions } from '@tanstack/react-query'

import { MAX_BYTES, type Problem } from '../../domain/publication.ts'
import { getAccount, publishWishlist } from '../../server/publish.functions.ts'
import type { Wishlist } from '../../storage/db.ts'

/** Whether this site can publish to GitHub, and who is signed in there. */
export const accountQuery = queryOptions({
  queryKey: ['github-account'],
  queryFn: () => getAccount(),
  retry: false,
})

export const SIGN_IN_FAILED = 'Signing in did not work. Please try again.'

export const isOutdated = ({ published, updatedAt }: Wishlist) =>
  published !== undefined && published.updatedAt !== updatedAt

export class PublishError extends Error {
  readonly problem: Problem

  constructor(problem: Problem) {
    super(problem)
    this.problem = problem
  }
}

async function compress(text: string) {
  const content = new Blob([text])
  if (content.size > MAX_BYTES) throw new PublishError('too-large')
  return new Response(content.stream().pipeThrough(new CompressionStream('gzip'))).blob()
}

/** Creates the Gist, or updates the given one. */
export async function publish(name: string, gist: string | undefined, dim: string, backup: string) {
  const form = new FormData()
  form.set('name', name)
  if (gist) form.set('gist', gist)
  form.set('dim', await compress(dim))
  form.set('backup', await compress(backup))
  const result = await publishWishlist({ data: form })
  if (typeof result === 'string') throw new PublishError(result)
  return result
}
