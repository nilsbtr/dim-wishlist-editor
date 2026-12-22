import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { type ReactNode, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import type { ListSession } from '../../storage/session.ts'
import { buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { Hint } from '../../ui/hint.tsx'
import { Breadcrumbs } from './breadcrumbs.tsx'
import { EditorMenu } from './editor-menu.tsx'
import { ExportButton, SaveWarning, UndoRedo } from './list-actions.tsx'

interface EditorBarProps {
  armory: Armory
  session: ListSession
  /** Set on the page of a weapon. */
  weapon?: CatalogWeapon
  onStep?: (weapon: number) => void
  /** The search in the middle. */
  children: ReactNode
}

/** The one bar above everything inside a wishlist: where you are, search and all actions. */
export function EditorBar({ armory, session, weapon, onStep, children }: EditorBarProps) {
  const { list } = useSyncExternalStore(session.subscribe, session.getState)
  const back = weapon ? `Back to ${list.name}` : 'Back to your wishlists'
  const backClass = buttonClass({ look: 'icon', size: 'small' })

  return (
    <div className="sticky top-0 z-30 shrink-0">
      <SaveWarning session={session} />
      <header className="border-b bg-well">
        <div className="mx-auto flex max-w-480 items-center gap-x-4 gap-y-1.5 px-3 max-lg:gap-x-2 py-1.5 max-sm:flex-wrap max-sm:gap-x-0.5 max-sm:px-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 max-sm:gap-0.5">
            <Hint text={back}>
              {weapon ? (
                <Link
                  to="/lists/$listId"
                  params={{ listId: list.id }}
                  search={(search) => search}
                  aria-label={back}
                  className={backClass}
                >
                  <ArrowLeft size={18} />
                </Link>
              ) : (
                <Link to="/lists" aria-label={back} className={backClass}>
                  <ArrowLeft size={18} />
                </Link>
              )}
            </Hint>
            <Breadcrumbs list={list} weapon={weapon?.name} />
          </div>
          {children}
          <div
            className={cx(
              'flex items-center justify-end gap-0.5',
              // Both sides grow alike, so a wide search field sits in the middle.
              weapon ? 'lg:flex-1' : 'sm:flex-1',
            )}
          >
            <UndoRedo session={session} onStep={onStep} />
            <ExportButton armory={armory} session={session} />
            <EditorMenu session={session} />
          </div>
        </div>
      </header>
    </div>
  )
}
