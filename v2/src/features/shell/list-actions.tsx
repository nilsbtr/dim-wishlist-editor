import { formatForDisplay, useHotkey } from '@tanstack/react-hotkeys'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useNavigate } from '@tanstack/react-router'
import { Download, Redo2, Undo2 } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { ListSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { Hint } from '../../ui/hint.tsx'
import { ExportDialog } from '../lists/export-dialog.tsx'
import { accountQuery, isOutdated } from '../publish/publish.ts'

interface UndoRedoProps {
  session: ListSession
  /** Called with the weapon that an undone or repeated step belongs to. */
  onStep?: ((weapon: number) => void) | undefined
}

export function UndoRedo({ session, onStep }: UndoRedoProps) {
  const { canUndo, canRedo } = useSyncExternalStore(session.subscribe, session.getState)
  const step = (weapon: number | undefined) => {
    if (weapon !== undefined) onStep?.(weapon)
  }
  const undo = () => step(session.undo())
  const redo = () => step(session.redo())
  useHotkey('Mod+Z', undo, { ignoreInputs: true })
  useHotkey('Mod+Shift+Z', redo, { ignoreInputs: true })

  return (
    <>
      <Hint text={`Undo (${formatForDisplay('Mod+Z')})`}>
        <Button look="icon" size="small" aria-label="Undo" disabled={!canUndo} onClick={undo}>
          <Undo2 size={17} />
        </Button>
      </Hint>
      <Hint text={`Redo (${formatForDisplay('Mod+Shift+Z')})`}>
        <Button look="icon" size="small" aria-label="Redo" disabled={!canRedo} onClick={redo}>
          <Redo2 size={17} />
        </Button>
      </Hint>
    </>
  )
}

/** How the address ends after signing in at GitHub. */
const SIGN_IN: Record<string, 'done' | 'failed'> = { link: 'done', 'link-failed': 'failed' }

export function ExportButton({ armory, session }: { armory: Armory; session: ListSession }) {
  const [open, setOpen] = useState(false)
  const { list } = useSyncExternalStore(session.subscribe, session.getState)
  // The window should not change its size because the answer comes late.
  useQuery(accountQuery)
  const navigate = useNavigate()
  const signIn = SIGN_IN[useLocation().hash]
  const outdated = isOutdated(list)
  const close = () => {
    setOpen(false)
    if (signIn) void navigate({ to: '.', search: true, hash: '', replace: true })
  }
  return (
    <>
      <Button
        look="primary"
        size="small"
        aria-label={outdated ? 'Export, the link for DIM is out of date' : undefined}
        title={outdated ? 'The link for DIM is out of date' : undefined}
        className="relative ml-2 max-sm:ml-1 max-sm:px-2.5"
        onClick={() => setOpen(true)}
      >
        <Download size={16} />
        <span className="max-sm:sr-only">Export</span>
        {outdated && (
          <span className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-ground bg-ink" />
        )}
      </Button>
      <ExportDialog
        open={open || signIn !== undefined}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        armory={armory}
        session={session}
        signIn={signIn}
      />
    </>
  )
}

/** Shown while the browser refuses to save. */
export function SaveWarning({ session }: { session: ListSession }) {
  const { saveFailed } = useSyncExternalStore(session.subscribe, session.getState)
  if (!saveFailed) return null
  return (
    <p
      role="alert"
      className="border-b border-trash/40 bg-[color-mix(in_oklab,var(--trash)_12%,var(--ground))] px-6 py-2 text-small text-trash"
    >
      Your browser could not save the last change. Export a copy to be safe.
    </p>
  )
}
