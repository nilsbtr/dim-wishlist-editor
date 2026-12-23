import { useMutation } from '@tanstack/react-query'
import { type ReactNode, useState, useSyncExternalStore } from 'react'

import { resetLink, ShareError, shareList, stopSharing, linkOf } from '../../storage/share.ts'
import type { ListSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { CopyButton } from '../../ui/copy-button.tsx'
import { boxClass, Dialog, DialogActions } from '../../ui/dialog.tsx'
import { Notice, noticeActionClass } from '../../ui/notice.tsx'
import { fieldClass } from '../../ui/popup.ts'
import { countUnknown, reloadToSee } from './share-button.tsx'
import type { ShareWindowProps } from './share-window.tsx'
import { useSync } from './use-sync.ts'
import { describeConnection, peopleHere, PROBLEMS } from './words.ts'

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
    title: 'Replace the link?',
    text: 'The old link stops working. Everybody who came with it keeps a copy of their own, and needs the new link to go on together with you.',
    action: 'Replace link',
    run: resetLink,
  },
  stop: {
    title: 'Stop sharing?',
    text: 'The link stops working, and the wishlist is deleted from the server. Everybody keeps a copy of their own.',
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
            Everybody who has the link can open this wishlist and change it. You see each other’s
            changes within a second, and nobody needs an account.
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
            {task.isPending ? 'Creating link' : 'Create link'}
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
  const isOwner = share.role === 'owner'
  return (
    <>
      <Box>
        <LinkField label="Link to work on it together" url={linkOf(share)} />
        <Status session={session} />
      </Box>
      {unknown > 0 && (
        <Notice look="info" className="mt-3" actions={<ReloadButton />}>
          {reloadToSee(unknown)} Somebody added it with a newer version of this app.
        </Notice>
      )}
      <p className="mt-3 text-note text-pretty text-quiet">
        {isOwner
          ? 'Anybody with the link can change the list, so only give it to people you trust.'
          : 'Somebody shared this wishlist with you. If you delete it here, the others keep it.'}
      </p>
      <DialogActions>
        {isOwner && (
          <span className="mr-auto -ml-4 flex flex-wrap max-sm:-ml-3 max-sm:*:px-3">
            <Button onClick={() => setAsking('reset')}>Replace link</Button>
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
    <label className="block">
      <span className="font-semibold">{label}</span>
      <span className="mt-2 flex gap-2.5">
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

/** Who is here, and whether changes get to them. */
function Status({ session }: { session: ListSession }) {
  const { connection } = useSyncExternalStore(session.subscribe, session.getState)
  const status = connection?.status
  return (
    <p role="status" className="mt-2.5 text-pretty text-quiet">
      {status === 'online' && (
        <span className="font-medium text-ink">{peopleHere(connection!.people)}. </span>
      )}
      {describeConnection(connection)} {status === 'outdated' && <ReloadButton />}
    </p>
  )
}

const ReloadButton = () => (
  <button type="button" onClick={() => location.reload()} className={noticeActionClass}>
    Reload
  </button>
)
