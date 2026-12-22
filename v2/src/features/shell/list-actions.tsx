import { useHotkey } from '@tanstack/react-hotkeys'
import { Download, Redo2, Undo2 } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { ListSession } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { Hint } from '../../ui/hint.tsx'
import { ExportDialog } from '../lists/export-dialog.tsx'

interface ListActionsProps {
  armory: Armory
  session: ListSession
  /** Called with the weapon that an undone or repeated step belongs to. */
  onStep?: (weapon: number) => void
}

/** Undo, redo and export, on every page of a wishlist. */
export function ListActions({ armory, session, onStep }: ListActionsProps) {
  const { canUndo, canRedo } = useSyncExternalStore(session.subscribe, session.getState)
  const [exporting, setExporting] = useState(false)

  const step = (weapon: number | undefined) => {
    if (weapon !== undefined) onStep?.(weapon)
  }
  const undo = () => step(session.undo())
  const redo = () => step(session.redo())
  useHotkey('Mod+Z', undo, { ignoreInputs: true })
  useHotkey('Mod+Shift+Z', redo, { ignoreInputs: true })

  return (
    <div className="flex shrink-0 items-center gap-1">
      <Hint text="Undo">
        <Button look="icon" size="small" aria-label="Undo" disabled={!canUndo} onClick={undo}>
          <Undo2 size={17} />
        </Button>
      </Hint>
      <Hint text="Redo">
        <Button look="icon" size="small" aria-label="Redo" disabled={!canRedo} onClick={redo}>
          <Redo2 size={17} />
        </Button>
      </Hint>
      <Button
        look="primary"
        size="small"
        className="ml-1.5 max-sm:px-2.5"
        onClick={() => setExporting(true)}
      >
        <Download size={16} />
        <span className="max-sm:sr-only">Export</span>
      </Button>
      <ExportDialog
        open={exporting}
        onOpenChange={setExporting}
        armory={armory}
        session={session}
      />
    </div>
  )
}

/** Shown while the browser refuses to save. */
export function SaveWarning({ session }: { session: ListSession }) {
  const { saveFailed } = useSyncExternalStore(session.subscribe, session.getState)
  if (!saveFailed) return null
  return (
    <p
      role="alert"
      className="border-b border-trash/40 bg-trash/12 px-6 py-2 text-small text-trash"
    >
      Your browser could not save the last change. Export a copy to be safe.
    </p>
  )
}
