import { useMutation } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type ReactNode, useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { LIMITS } from '../../domain/sharing/limits.ts'
import {
  linkOf,
  readName,
  resetLinks,
  saveName,
  ShareError,
  shareList,
  stopSharing,
} from '../../storage/share.ts'
import type { ListSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { CopyButton } from '../../ui/copy-button.tsx'
import { boxClass, Dialog, DialogActions } from '../../ui/dialog.tsx'
import { Notice, noticeActionClass } from '../../ui/notice.tsx'
import { fieldClass } from '../../ui/popup.ts'
import { countUnknown, reloadToSee } from './share-button.tsx'
import type { ShareWindowProps } from './share-window.tsx'
import { useSync } from './use-sync.ts'
import { describeConnection, PROBLEMS, VIEW_ONLY } from './words.ts'

/** Shares a wishlist, and shows how that is going. */
export default function ShareDialog({ open, onOpenChange, ...props }: ShareWindowProps) {
  const { list } = useSyncExternalStore(props.session.subscribe, props.session.getState)
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={`Share “${list.name}”`}>
      <SharePanel {...props} onClose={() => onOpenChange(false)} />
    </Dialog>
  )
}

/** Both of them can only be done by whoever shared the wishlist, and nobody can undo them. */
const QUESTIONS = {
  reset: {
    title: 'Replace the links?',
    text: 'Both old links stop working. Everybody who came with one keeps a copy of their own, and needs a new link to go on together with you.',
    action: 'Replace links',
    run: resetLinks,
  },
  stop: {
    title: 'Stop sharing?',
    text: 'The links stop working, and the wishlist is deleted from the server. Everybody keeps a copy of their own.',
    action: 'Stop sharing',
    run: stopSharing,
  },
}

type SharePanelProps = Omit<ShareWindowProps, 'open' | 'onOpenChange'> & { onClose: () => void }

function SharePanel({ armory, session, onClose }: SharePanelProps) {
  const { share, sheets } = useSyncExternalStore(session.subscribe, session.getState)
  // The list of all wishlists does not keep any of them up to date.
  useSync(session)
  const [asking, setAsking] = useState<keyof typeof QUESTIONS>()
  const task = useMutation({
    mutationFn: (run: (session: ListSession) => Promise<void>) => run(session),
    onSuccess: () => setAsking(undefined),
    onError: (error) => console.error('Sharing did not work', error),
  })
  const problem = task.error && (
    <Notice look="error" className="mt-4">
      {PROBLEMS[task.error instanceof ShareError ? task.error.reason : 'failed']}
    </Notice>
  )

  if (!share)
    return (
      <>
        <Box>
          <p className="font-semibold">Work on it together</p>
          <p className="mt-1 text-pretty text-quiet">
            You get two links: one for people who can change the wishlist, and one for those who may
            only look at it. All of you see a change within a second, and nobody needs an account.
          </p>
          <p className="mt-2 text-pretty text-quiet">
            Until now the list is only in this browser. To share it, it is also stored on a server
            in the EU, until you stop sharing or nobody opens it for a year.
          </p>
        </Box>
        {problem}
        <DialogActions>
          <Button look="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button look="primary" disabled={task.isPending} onClick={() => task.mutate(shareList)}>
            {task.isPending ? 'Creating links' : 'Create links'}
          </Button>
        </DialogActions>
      </>
    )

  if (asking) {
    const { title, text, action, run } = QUESTIONS[asking]
    return (
      <>
        <Box>
          <p className="font-semibold">{title}</p>
          <p className="mt-1 text-pretty text-quiet">{text}</p>
        </Box>
        {problem}
        <DialogActions>
          <Button
            look="outline"
            onClick={() => {
              setAsking(undefined)
              task.reset()
            }}
          >
            Cancel
          </Button>
          <Button look="danger" disabled={task.isPending} onClick={() => task.mutate(run)}>
            {action}
          </Button>
        </DialogActions>
      </>
    )
  }

  const unknown = countUnknown(armory, sheets)
  const { role, links } = share
  return (
    <>
      <Box>
        {links.edit && (
          <LinkField label="Link to work on it together" url={linkOf(share, links.edit)} />
        )}
        <LinkField label="Link to only look at it" url={linkOf(share, links.view)} />
        <p className="mt-3 text-pretty text-quiet">
          {role === 'owner'
            ? 'Anybody with the first link can change the list, so only give it to people you trust.'
            : role === 'edit'
              ? 'Somebody shared this wishlist with you. If you delete it here, the others keep it.'
              : VIEW_ONLY}
        </p>
      </Box>
      {unknown > 0 && (
        <Notice look="info" className="mt-3" actions={<ReloadButton />}>
          {reloadToSee(unknown)} Somebody added it with a newer version of this app.
        </Notice>
      )}
      <People armory={armory} session={session} onLeave={onClose} />
      <DialogActions>
        {role === 'owner' && (
          <span className="mr-auto -ml-4 flex flex-wrap max-sm:-ml-3 max-sm:*:px-3">
            <Button onClick={() => setAsking('reset')}>Replace links</Button>
            <Button onClick={() => setAsking('stop')}>Stop sharing</Button>
          </span>
        )}
        <Button look="outline" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </>
  )
}

const Box = ({ children }: { children: ReactNode }) => (
  <div className={`${boxClass} mt-4`}>{children}</div>
)

function LinkField({ label, url }: { label: string; url: string }) {
  return (
    <label className="block not-first:mt-3.5">
      <span className="font-semibold">{label}</span>
      <span className="mt-1.5 flex gap-2.5">
        <input
          readOnly
          value={url}
          onFocus={({ target }) => target.select()}
          className={`${fieldClass} h-10 min-w-0`}
        />
        <CopyButton text={() => url} />
      </span>
    </label>
  )
}

interface PeopleProps {
  armory: Armory
  session: ListSession
  /** Called when a link leads to another page. */
  onLeave: () => void
}

/** Who is here, what they have open, and whether changes get to them. */
function People({ armory, session, onLeave }: PeopleProps) {
  const { list, connection, canEdit } = useSyncExternalStore(session.subscribe, session.getState)
  const [name, setName] = useState(readName)
  const row = 'flex min-h-10 items-center justify-between gap-4 text-small'
  return (
    <section className="mt-4">
      <h3 className="text-note font-medium text-quiet">Who is here</h3>
      <ul className="mt-1 divide-y divide-line/60">
        <li className={`${row} pb-2`}>
          You
          <input
            aria-label="Your name"
            placeholder="Your name, if you like"
            autoComplete="off"
            maxLength={LIMITS.person}
            value={name}
            onChange={({ target }) => {
              setName(target.value)
              saveName(target.value.trim())
              session.introduce(session.openWeapon)
            }}
            className={`${fieldClass} h-9 max-w-52 min-w-0 pointer-coarse:h-11`}
          />
        </li>
        {connection?.people.map((person, index) => {
          const weapon = person.weapon === undefined ? undefined : armory.weapon(person.weapon)
          return (
            // Nothing but their place tells two people without a name apart.
            <li key={index} className={row}>
              <span className="min-w-0 truncate font-medium">{person.name ?? 'Somebody'}</span>
              {weapon ? (
                <Link
                  to="/lists/$listId/weapons/$weapon"
                  params={{ listId: list.id, weapon: weapon.hash }}
                  onClick={onLeave}
                  className="min-w-0 truncate rounded-sm text-quiet underline decoration-line underline-offset-3 hover:text-ink"
                >
                  {weapon.name}
                </Link>
              ) : (
                <span className="text-quiet">All weapons</span>
              )}
            </li>
          )
        })}
      </ul>
      <p role="status" className="mt-2 text-note text-pretty text-quiet">
        {describeConnection(connection, canEdit)}{' '}
        {connection?.status === 'outdated' && <ReloadButton />}
      </p>
    </section>
  )
}

const ReloadButton = () => (
  <button type="button" onClick={() => location.reload()} className={noticeActionClass}>
    Reload
  </button>
)
