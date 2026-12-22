import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'

import { plural } from '../../domain/labels.ts'
import type { Wishlist } from '../../storage/db.ts'
import { cx } from '../../ui/classes.ts'

const linkClass = 'block truncate rounded-sm text-quiet transition-colors hover:text-ink'

const Separator = ({ className }: { className: string }) => (
  <ChevronRight size={14} aria-hidden className={cx('shrink-0 text-quiet/70', className)} />
)

interface BreadcrumbsProps {
  list: Wishlist
  /** Set on the page of a weapon. */
  weapon?: string | undefined
}

/** Where the player is. Small screens leave out what the back button already says. */
export function Breadcrumbs({ list, weapon }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-small whitespace-nowrap">
        <li className="shrink-0 max-lg:hidden">
          <Link to="/lists" className={linkClass}>
            Wishlists
          </Link>
        </li>
        <Separator className="max-lg:hidden" />
        {weapon === undefined ? (
          <>
            <li aria-current="page" className="min-w-0">
              <h1 title={list.description} className="truncate font-semibold">
                {list.name}
              </h1>
            </li>
            <li className="shrink-0 pl-1.5 text-note text-quiet max-[85rem]:hidden">
              {plural(list.weapons, 'weapon')}, {plural(list.rolls, 'roll')}
            </li>
          </>
        ) : (
          <>
            <li className="min-w-0">
              {/* The search comes along, so its results are still there. */}
              <Link
                to="/lists/$listId"
                params={{ listId: list.id }}
                search={(search) => search}
                className={linkClass}
              >
                {list.name}
              </Link>
            </li>
            <Separator className="max-sm:hidden" />
            <li aria-current="page" className="min-w-0 truncate font-semibold max-sm:hidden">
              {weapon}
            </li>
          </>
        )}
      </ol>
    </nav>
  )
}
