import { Link } from '@tanstack/react-router'
import type { KeyboardEvent } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import type { Sheets } from '../../storage/session.ts'
import { cx } from '../../ui/classes.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'
import { Hint } from '../../ui/hint.tsx'

interface RecentBarProps {
  armory: Armory
  listId: string
  /** The weapons that were edited last, most recent first. */
  recent: number[]
  sheets: Sheets
  selected: number
}

const STEPS: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }

function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const step = STEPS[event.key]
  if (!step) return
  event.preventDefault()
  const links = [...event.currentTarget.closest('ul')!.querySelectorAll('a')]
  links[links.findIndex((link) => link === event.currentTarget) + step]?.focus()
}

/**
 * Works like the tabs of a text editor, but takes care of itself: every weapon that gets edited
 * shows up on top, the oldest ones leave. A weapon that was only opened is there while it is open.
 */
export function RecentBar({ armory, listId, recent, sheets, selected }: RecentBarProps) {
  const shown = recent.includes(selected) ? recent : [selected, ...recent]
  return (
    <nav
      aria-label="Recently edited weapons"
      className="flex shrink-0 border-line/60 max-lg:items-center max-lg:gap-1.5 max-lg:overflow-x-auto max-lg:border-b max-lg:px-3 max-lg:py-2 max-lg:[scrollbar-width:none] lg:w-15 lg:flex-col lg:border-r lg:py-3 xl:w-19 2xl:w-52 2xl:px-2 min-[110rem]:w-64 min-[110rem]:px-3"
    >
      <p className="px-2 pt-1 pb-2 text-note font-medium text-quiet max-2xl:hidden">
        Recently edited
      </p>
      <ul className="flex max-lg:gap-1.5 lg:min-h-0 lg:flex-col lg:gap-0.5 lg:overflow-y-auto lg:[scrollbar-width:none]">
        {shown.map((hash) => {
          const weapon = armory.weapon(hash)
          if (!weapon) return null
          const count = sheets.get(hash)?.length ?? 0
          const isOpen = hash === selected
          return (
            <li key={hash} className="shrink-0 animate-rise">
              <Hint
                side="right"
                text={`${weapon.name}, ${count > 0 ? plural(count, 'roll') : 'no rolls yet'}`}
                className="2xl:hidden"
              >
                <Link
                  to="/lists/$listId/weapons/$weapon"
                  params={{ listId, weapon: hash }}
                  search={(search) => search}
                  aria-current={isOpen ? 'page' : undefined}
                  // One stop for the Tab key. The arrow keys go on from there.
                  tabIndex={isOpen ? 0 : -1}
                  onKeyDown={moveFocus}
                  className={cx(
                    'group relative flex items-center gap-3 rounded-lg -outline-offset-2 transition-colors lg:px-2 lg:py-1.5 xl:px-4 2xl:px-2 2xl:py-2',
                    isOpen ? 'lg:bg-accent/11' : 'lg:hover:bg-ink/6',
                  )}
                >
                  <span
                    aria-hidden
                    className={cx(
                      'absolute inset-y-2 left-0 w-0.75 rounded-r-full bg-accent transition-opacity max-lg:hidden',
                      !isOpen && 'opacity-0',
                    )}
                  />
                  <WeaponIcon
                    icon={weapon.icon}
                    watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
                    rarity={weapon.rarity}
                    className={cx(
                      'size-11 transition-opacity 2xl:size-10',
                      isOpen
                        ? 'max-lg:outline-2 max-lg:outline-offset-1 max-lg:outline-accent'
                        : 'opacity-75 group-hover:opacity-100',
                    )}
                  />
                  <span className="min-w-0 max-2xl:sr-only">
                    <span
                      className={cx(
                        'block truncate text-small font-medium',
                        isOpen ? 'text-accent-ink' : 'text-ink',
                      )}
                    >
                      {weapon.name}
                    </span>
                    <span className="block truncate text-note text-quiet">
                      {count > 0 ? plural(count, 'roll') : 'No rolls yet'}
                    </span>
                  </span>
                </Link>
              </Hint>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
