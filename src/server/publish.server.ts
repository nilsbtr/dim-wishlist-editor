import { promisify } from 'node:util'
import { gunzip } from 'node:zlib'

import * as z from 'zod'

import {
  BACKUP_FILE,
  DIM_FILE,
  MAX_BYTES,
  type Problem,
  type Publication,
} from '../domain/publication.ts'
import { callGithub, forgetAccount, githubConfig, usableAccount } from './github.server.ts'

const unpack = async (file: File) =>
  (await promisify(gunzip)(await file.arrayBuffer(), { maxOutputLength: MAX_BYTES })).toString(
    'utf8',
  )

const gistSchema = z.object({
  id: z.string(),
  html_url: z.url(),
  owner: z.object({ login: z.string() }),
})

/** Calls GitHub for the signed-in user and sorts its answers by what the user can do about them. */
async function request(method: string, path: string, body?: unknown): Promise<Response | Problem> {
  const config = githubConfig()
  const account = config && (await usableAccount(config))
  if (!account) {
    forgetAccount()
    return 'signed-out'
  }
  const response = await callGithub(config, account.token, method, path, body)
  if (response.ok) return response
  if (response.status === 401) {
    forgetAccount()
    return 'signed-out'
  }
  if (response.status === 404) return 'missing'
  console.error(`GitHub answered ${method} ${path} with ${response.status}`)
  return 'failed'
}

export interface PublishRequest {
  name: string
  /** The Gist to update. Without it, a new one is created. */
  gist: string | undefined
  /** Both files are compressed, because hosts limit the size of a request. */
  dim: File
  backup: File
}

export async function publish({ name, gist, dim, backup }: PublishRequest) {
  const content = {
    description: `${name} (wishlist for Destiny Item Manager)`,
    files: {
      [DIM_FILE]: { content: await unpack(dim) },
      [BACKUP_FILE]: { content: await unpack(backup) },
    },
  }
  const response = await (gist
    ? request('PATCH', `/gists/${gist}`, content)
    : request('POST', '/gists', { ...content, public: false }))
  if (typeof response === 'string') return response
  const { id, html_url: page, owner } = gistSchema.parse(await response.json())
  // GitHub's own link leads to one version forever. Without the version it follows every update.
  const url = `https://gist.githubusercontent.com/${owner.login}/${id}/raw/${DIM_FILE}`
  return { gist: id, owner: owner.login, url, page } satisfies Publication
}

export async function unpublish(gist: string): Promise<Problem | undefined> {
  const response = await request('DELETE', `/gists/${gist}`)
  // Somebody was faster. The result is the same.
  return typeof response === 'string' && response !== 'missing' ? response : undefined
}
