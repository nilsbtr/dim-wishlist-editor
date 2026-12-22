import { Link } from '@tanstack/react-router'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { type ReactNode, useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import type { ListSession } from '../../storage/session.ts'
import { buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { Hint } from '../../ui/hint.tsx'
import { useMedia } from '../../ui/use-media.ts'
import { Breadcrumbs } from './breadcrumbs.tsx'
import { EditorMenu } from './editor-menu.tsx'
import { ExportButton, SaveWarning, UndoRedo } from './list-actions.tsx'

/** Sites to look things up. On the page of a weapon they open that weapon. */
const sitesFor = (weapon: number | undefined): [name: string, url: string][] => [
  ['DIM', 'https://app.destinyitemmanager.com/'],
  ['light.gg', weapon ? `https://www.light.gg/db/items/${weapon}/` : 'https://www.light.gg/'],
  ['destiny.report', weapon ? `https://destiny.report/w/${weapon}` : 'https://destiny.report/'],
]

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
  const sites = sitesFor(weapon?.hash)
  const sitesFit = useMedia('(width >= 85rem)')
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
            {sitesFit && (
              <div className="mx-1.5 flex items-center border-x px-1.5">
                {sites.map(([name, url]) => (
                  <a
                    key={name}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonClass({ size: 'small' }, 'gap-1.5 px-2')}
                  >
                    {name}
                    <ExternalLink size={13} aria-hidden className="opacity-70" />
                  </a>
                ))}
              </div>
            )}
            <ExportButton armory={armory} session={session} />
            <EditorMenu session={session} sites={sitesFit ? [] : sites} />
          </div>
        </div>
      </header>
    </div>
  )
}
