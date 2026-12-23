import { formatForDisplay } from '@tanstack/react-hotkeys'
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
import { dismissNotes, notify } from '../../ui/toaster.tsx'
import { useShortcut } from '../../ui/use-shortcut.ts'

interface UndoRedoProps {
  armory: Armory
  session: ListSession
  /** The weapon on screen. */
  weapon?: number | undefined
  /** Called with the weapon that an undone or repeated step belongs to. */
  onStep?: ((weapon: number) => void) | undefined
}

export function UndoRedo({ armory, session, weapon, onStep }: UndoRedoProps) {
  const { canUndo, canRedo, canEdit } = useSyncExternalStore(session.subscribe, session.getState)
  const step = (changed: number | undefined, verb: string) => {
    dismissNotes()
    if (changed === undefined) return
    onStep?.(changed)
    // The change may be far away in the table, or lead to another weapon.
    if (changed !== weapon) notify(`${verb} a change to ${armory.weapon(changed)?.name}`)
  }
  const undo = () => step(session.undo(), 'Undid')
  const redo = () => step(session.redo(), 'Redid')
  const options = { ignoreInputs: true, enabled: canEdit }
  useShortcut('Mod+Z', undo, options)
  useShortcut('Mod+Shift+Z', redo, options)
  if (!canEdit) return null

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

const OUTDATED = 'Your last changes are not in the link for DIM yet.'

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
      <Hint text={outdated ? OUTDATED : 'For DIM, or as a backup'}>
        <Button
          look="primary"
          size="small"
          className="relative ml-2 max-sm:ml-1 max-sm:min-w-11 max-sm:justify-center max-sm:px-2.5"
          onClick={() => setOpen(true)}
        >
          <Download size={16} aria-hidden />
          <span className="max-sm:sr-only">Export</span>
          {outdated && (
            <span className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-ground bg-ink">
              <span className="sr-only">. {OUTDATED}</span>
            </span>
          )}
        </Button>
      </Hint>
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
