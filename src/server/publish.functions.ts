import { createServerFn } from '@tanstack/react-start'
import * as z from 'zod'

import { currentAccount, forgetAccount, githubConfig, revokeToken } from './github.server.ts'
import { publish, unpublish } from './publish.server.ts'

const gistId = z.string().regex(/^[0-9a-f]+$/i)

const publishForm = z.object({
  name: z.string(),
  gist: gistId.optional(),
  dim: z.instanceof(File),
  backup: z.instanceof(File),
})

/** Whether this site can publish at all, and who is signed in. */
export const getAccount = createServerFn().handler(() => {
  const config = githubConfig()
  return { available: Boolean(config), login: config && currentAccount(config)?.login }
})

export const publishWishlist = createServerFn({ method: 'POST' })
  .validator((form: FormData) => publishForm.parse(Object.fromEntries(form)))
  .handler(({ data }) => publish({ ...data, gist: data.gist }))

export const unpublishWishlist = createServerFn({ method: 'POST' })
  .validator(gistId)
  .handler(({ data }) => unpublish(data))

export const signOut = createServerFn({ method: 'POST' }).handler(async () => {
  const config = githubConfig()
  const account = config && currentAccount(config)
  forgetAccount()
  if (account)
    await revokeToken(config, account.token).catch((error: unknown) =>
      console.error('Could not revoke a token', error),
    )
})
