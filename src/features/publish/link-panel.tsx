import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useRouter } from '@tanstack/react-router'
import { ExternalLink } from 'lucide-react'
import { type ReactNode, useState, useSyncExternalStore } from 'react'

import type { Problem } from '../../domain/publication.ts'
import { signOut, unpublishWishlist } from '../../server/publish.functions.ts'
import type { Published } from '../../storage/db.ts'
import type { ListSession } from '../../storage/session.ts'
import { Button, buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { CopyButton } from '../../ui/copy-button.tsx'
import { boxClass, DialogActions } from '../../ui/dialog.tsx'
import { Notice } from '../../ui/notice.tsx'
import { fieldClass, textLinkClass } from '../../ui/popup.ts'
import { DimSteps } from '../lists/dim-steps.tsx'
import { accountQuery, isOutdated, publish, PublishError, SIGN_IN_FAILED } from './publish.ts'

const PROBLEMS: Record<Problem | 'sign-in' | 'other-account', string> = {
  'sign-in': SIGN_IN_FAILED,
  'signed-out': 'GitHub signed you out. Sign in again to go on.',
  missing: 'The link was deleted on GitHub. Create a new one and replace the old one in DIM.',
  'other-account':
    'This link belongs to another GitHub account. Sign in with that one to change it, or create a new link and replace the old one in DIM.',
  'too-large': 'GitHub only serves files up to 10 MB, and this list is larger. Load it as a file.',
  failed: 'GitHub could not be reached or refused the request. Please try again.',
}

const time = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })
interface LinkPanelProps {
  session: ListSession
  /** The content of both files. */
  dim: string
  backup: () => string
  /** The user comes back from GitHub without being signed in. */
  signInFailed: boolean
  /** Settings that change what is published. */
  children: ReactNode
}

/** Publishes the wishlist to GitHub, so DIM can load it from a link. */
export function LinkPanel({ session, dim, backup, signInFailed, children }: LinkPanelProps) {
  const { list } = useSyncExternalStore(session.subscribe, session.getState)
  const queryClient = useQueryClient()
  const { data: account } = useQuery(accountQuery)
  const [removing, setRemoving] = useState(false)
  const setLogin = (login: string | undefined) =>
    queryClient.setQueryData(accountQuery.queryKey, { available: true, login })
  const task = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onError: (error) => {
      console.error('Publishing did not work', error)
      if (error instanceof PublishError && error.problem === 'signed-out') setLogin(undefined)
    },
  })

  const { published } = list
  const outdated = isOutdated(list)
  const login = account?.login
  const isForeign = Boolean(published && login && published.owner !== login)
  const problem = isForeign ? 'other-account' : problemOf(task.error, signInFailed && !login)
  /** The link on screen can no longer be changed from here. */
  const isLost = isForeign || problem === 'missing'

  const publishTo = (gist: string | undefined) =>
    task.mutate(async () => {
      const { name, updatedAt } = list
      const publication = await publish(name, gist, dim, backup())
      session.setPublished({ ...publication, at: Date.now(), updatedAt })
    })
  const remove = (gist: string) =>
    task.mutate(async () => {
      const failure = await unpublishWishlist({ data: gist })
      if (failure) throw new PublishError(failure)
      session.setPublished(undefined)
      setRemoving(false)
    })

  if (published && removing)
    return (
      <>
        <Box>
          <p className="font-semibold">Remove the link?</p>
          <p className="mt-1 text-pretty text-quiet">
            The Gist is deleted from your GitHub account, so DIM can no longer load it. The wishlist
            itself stays in this browser.
          </p>
        </Box>
        <Alert problem={problem} />
        <DialogActions>
          <Button look="outline" onClick={() => setRemoving(false)}>
            Cancel
          </Button>
          <Button look="danger" disabled={task.isPending} onClick={() => remove(published.gist)}>
            Remove link
          </Button>
        </DialogActions>
      </>
    )

  return (
    <>
      <Alert problem={problem} />
      {published && problem === 'missing' ? (
        <p className="mt-3 truncate text-note text-quiet">Old link: {published.url}</p>
      ) : (
        <Box>
          {published ? (
            <PublishedLink published={published} outdated={outdated} />
          ) : (
            <>
              <p className="font-semibold">A link that never changes</p>
              <p className="mt-1 text-pretty text-quiet">
                The list is saved as an unlisted Gist in your GitHub account, and DIM loads it from
                there. When you change something, publish it again and keep the same link.
              </p>
              <p className="mt-2 text-pretty text-quiet">
                Anyone who has the link can read the list.
              </p>
            </>
          )}
        </Box>
      )}
      {children}
      {account && (
        <DialogActions>
          {login && (
            <p className="mr-auto self-center text-note text-quiet max-sm:w-full">
              Signed in as <b className="font-medium text-ink">{login}</b>
              <br />
              <button
                type="button"
                className={textLinkClass}
                onClick={() => {
                  setLogin(undefined)
                  void signOut()
                }}
              >
                Sign out
              </button>
            </p>
          )}
          {!login && (
            <SignIn list={list.id} look={published && !outdated ? 'outline' : 'primary'} />
          )}
          {login && published && !isLost && (
            <Button onClick={() => setRemoving(true)}>Remove link</Button>
          )}
          {login && (
            <Button
              look="primary"
              disabled={task.isPending || list.rolls === 0 || (published && !outdated && !isLost)}
              onClick={() => publishTo(isLost ? undefined : published?.gist)}
            >
              {task.isPending ? 'Publishing' : labelFor(published !== undefined, isLost)}
            </Button>
          )}
        </DialogActions>
      )}
    </>
  )
}

function labelFor(isPublished: boolean, isLost: boolean) {
  if (isLost) return 'Create a new link'
  return isPublished ? 'Publish changes' : 'Create link'
}

function problemOf(error: Error | null, signInFailed: boolean) {
  if (error) return error instanceof PublishError ? error.problem : 'failed'
  return signInFailed ? 'sign-in' : undefined
}

const Box = ({ children }: { children: ReactNode }) => (
  <div className={cx(boxClass, 'mt-4')}>{children}</div>
)

const Alert = ({ problem }: { problem: keyof typeof PROBLEMS | undefined }) =>
  problem && (
    <Notice look="error" className="mt-4">
      {PROBLEMS[problem]}
    </Notice>
  )

function PublishedLink({ published, outdated }: { published: Published; outdated: boolean }) {
  return (
    <>
      <div className="flex gap-2.5">
        <input
          readOnly
          aria-label="Link for DIM"
          value={published.url}
          onFocus={({ target }) => target.select()}
          className={cx(fieldClass, 'h-10 min-w-0')}
        />
        <CopyButton text={() => published.url} />
      </div>
      <p role="status" className="mt-2.5 text-quiet">
        {outdated ? (
          <span className="font-medium text-accent-ink">
            Your last changes are not published yet.
          </span>
        ) : (
          <>Up to date. Published {time.format(published.at)}.</>
        )}{' '}
        <a href={published.page} target="_blank" rel="noreferrer" className={textLinkClass}>
          View on GitHub
          <ExternalLink size={12} aria-hidden className="ml-1 inline align-[-1px]" />
        </a>
      </p>
      <div className="mt-4 border-t pt-4">
        <DimSteps>
          <li>Paste the link under “Add another wish list”.</li>
          <li>
            After you publish changes, choose “Refresh Wishlist” there. On its own, DIM looks only
            once a day and can miss changes to existing rolls.
          </li>
        </DimSteps>
      </div>
    </>
  )
}

/** GitHub asks the user and then leads back to this window. */
function SignIn({ list, look }: { list: string; look: 'primary' | 'outline' }) {
  const router = useRouter()
  const { pathname, searchStr } = useLocation()
  const { href } = router.buildLocation({
    to: '/lists/$listId',
    params: { listId: list },
    search: { mine: true },
  })
  const returnTo = pathname.includes(list) ? pathname + searchStr : href
  return (
    <a
      href={`/auth/github?returnTo=${encodeURIComponent(returnTo)}`}
      className={buttonClass({ look })}
    >
      Sign in with GitHub
    </a>
  )
}
