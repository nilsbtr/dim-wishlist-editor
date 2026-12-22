import { Link } from '@tanstack/react-router'
import { Search } from 'lucide-react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import type { Sheets } from '../../storage/session.ts'
import { cx } from '../../ui/classes.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'
import { Kbd } from '../../ui/surfaces.tsx'

interface RecentBarProps {
  armory: Armory
  listId: string
  /** The weapons that were edited last, most recent first. */
  recent: number[]
  sheets: Sheets
  selected: number
  onSearch: () => void
}

/**
 * Works like the tabs of a text editor, but takes care of itself: every weapon that gets edited
 * shows up on top, the oldest ones leave. A weapon that was only opened is there while it is open.
 */
export function RecentBar({ armory, listId, recent, sheets, selected, onSearch }: RecentBarProps) {
  const shown = recent.includes(selected) ? recent : [selected, ...recent]
  return (
    <nav
      aria-label="Recently edited weapons"
      className="flex shrink-0 border-line/60 max-lg:items-center max-lg:gap-1.5 max-lg:overflow-x-auto max-lg:border-b max-lg:px-4 max-lg:py-2 max-lg:[scrollbar-width:none] lg:w-19 lg:flex-col lg:border-r lg:py-4 2xl:w-64 2xl:px-3"
    >
      <button
        type="button"
        onClick={onSearch}
        title="Open another weapon"
        className="group flex shrink-0 items-center gap-2.5 rounded-md text-small text-quiet transition-colors hover:text-ink max-2xl:size-11 max-2xl:justify-center max-2xl:border max-2xl:border-dashed max-2xl:hover:border-accent-ink max-2xl:hover:text-accent-ink lg:mx-auto 2xl:h-10 2xl:w-full 2xl:border 2xl:bg-ink/4 2xl:px-3 2xl:hover:border-ink/30"
      >
        <Search size={17} aria-hidden className="shrink-0" />
        <span className="max-2xl:sr-only">Open a weapon</span>
        <Kbd className="ml-auto max-2xl:hidden">/</Kbd>
      </button>
      <p className="px-1 pt-5 pb-2 text-note font-medium text-quiet max-2xl:hidden">
        Recently edited
      </p>
      <ul className="flex max-lg:gap-1.5 lg:min-h-0 lg:flex-col lg:gap-0.5 lg:overflow-y-auto lg:[scrollbar-width:none] max-2xl:lg:mt-3">
        {shown.map((hash) => {
          const weapon = armory.weapon(hash)
          if (!weapon) return null
          const count = sheets.get(hash)?.length ?? 0
          const isOpen = hash === selected
          return (
            <li key={hash} className="shrink-0 animate-rise">
              <Link
                to="/lists/$listId/weapons/$weapon"
                params={{ listId, weapon: hash }}
                search={(search) => search}
                aria-current={isOpen ? 'page' : undefined}
                title={weapon.name}
                className={cx(
                  'group relative flex items-center gap-3 rounded-lg -outline-offset-2 transition-colors lg:px-4 lg:py-1.5 2xl:px-2 2xl:py-2',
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
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
