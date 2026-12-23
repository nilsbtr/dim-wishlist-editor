import { type ReactNode, useState, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import type { ListSession } from '../../storage/session.ts'
import { cx } from '../../ui/classes.ts'
import { ShareButton } from '../share/share-button.tsx'
import { ShareWindow } from '../share/share-window.tsx'
import { Breadcrumbs } from './breadcrumbs.tsx'
import { EditorMenu } from './editor-menu.tsx'
import { ExportButton, UndoRedo } from './list-actions.tsx'
import { SaveWarning } from './save-warning.tsx'

interface EditorBarProps {
  armory: Armory
  session: ListSession
  /** Set on the page of a weapon. */
  weapon?: CatalogWeapon
  onStep?: (weapon: number) => void
  /** Leads to the next weapon, right beside the search it goes through. */
  stepper?: ReactNode
  /** The search in the middle. */
  children: ReactNode
}

/** The one bar above everything inside a wishlist: where you are, search and all actions. */
export function EditorBar({ armory, session, weapon, onStep, stepper, children }: EditorBarProps) {
  const { list, share } = useSyncExternalStore(session.subscribe, session.getState)
  const [sharing, setSharing] = useState(false)

  return (
    <div className="sticky top-0 z-30 shrink-0">
      <SaveWarning />
      <header className="border-b bg-well">
        <div className="mx-auto flex max-w-480 items-center gap-x-4 gap-y-1.5 px-4 max-lg:gap-x-2 py-1.5 max-sm:flex-wrap max-sm:gap-x-0.5 max-sm:px-3">
          <div className="min-w-0 flex-1">
            <Breadcrumbs
              list={list}
              weapon={weapon?.name}
              isShort={share !== undefined && !weapon}
            />
          </div>
          {children}
          <div
            className={cx(
              'flex items-center justify-end gap-0.5',
              // Both sides grow alike, so a wide search field sits in the middle.
              weapon ? 'lg:flex-1' : 'sm:flex-1',
            )}
          >
            {stepper}
            <UndoRedo armory={armory} session={session} weapon={weapon?.hash} onStep={onStep} />
            <ShareButton armory={armory} session={session} onClick={() => setSharing(true)} />
            <EditorMenu session={session} onShare={() => setSharing(true)} />
            <ExportButton armory={armory} session={session} />
          </div>
        </div>
      </header>
      <ShareWindow open={sharing} onOpenChange={setSharing} armory={armory} session={session} />
    </div>
  )
}
