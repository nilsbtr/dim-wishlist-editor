import { TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useSyncExternalStore } from 'react'

import { writeBackup } from '../../domain/backup.ts'
import {
  contentOf,
  getUnsaved,
  type ListSession,
  subscribeToUnsaved,
} from '../../storage/session.ts'
import { notify } from '../../ui/toaster.tsx'
import { downloadText } from '../lists/download.ts'

const actionClass =
  'flex h-9 items-center rounded-md px-2.5 font-semibold underline decoration-current/40 underline-offset-3 transition-colors hover:bg-trash/12 max-lg:h-11'

/** Shown while the browser refuses to save, wherever the player goes in the meantime. */
export function SaveWarning() {
  const sessions = useSyncExternalStore(subscribeToUnsaved, getUnsaved, getUnsaved)
  const isUnsaved = sessions.length > 0
  const wasUnsaved = useRef(isUnsaved)
  useEffect(() => {
    if (wasUnsaved.current && !isUnsaved) notify('Everything is saved again')
    wasUnsaved.current = isUnsaved
  }, [isUnsaved])

  if (!isUnsaved) return null
  return (
    <div
      role="alert"
      className="border-b border-trash/40 bg-[color-mix(in_oklab,var(--trash)_12%,var(--ground))] text-small text-trash"
    >
      {sessions.map((session) => (
        <Unsaved key={session.getState().list.id} session={session} />
      ))}
    </div>
  )
}

function Unsaved({ session }: { session: ListSession }) {
  const { list } = session.getState()
  const download = () =>
    downloadText(`${list.name}.json`, writeBackup(contentOf(session.getState())))
  return (
    <div className="mx-auto flex max-w-480 flex-wrap items-center gap-x-3 px-4 py-1 max-sm:px-3 max-sm:pt-2">
      <TriangleAlert size={16} aria-hidden className="shrink-0" />
      <p className="min-w-0 flex-1 text-pretty">
        <b className="font-semibold">Your changes to “{list.name}” are not saved yet.</b> The
        browser refuses to store them, so keep this page open.
      </p>
      <p className="-mr-2.5 flex max-sm:-ml-2.5 max-sm:w-full">
        <button type="button" className={actionClass} onClick={() => void session.save()}>
          Try again
        </button>
        <button type="button" className={actionClass} onClick={download}>
          Download a backup
        </button>
      </p>
    </div>
  )
}
