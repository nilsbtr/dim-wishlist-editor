import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

const linkClass = 'truncate rounded-sm text-quiet transition-colors hover:text-ink'

interface BreadcrumbsProps {
  /** Set below a wishlist. Its link keeps the search, so the results are still there. */
  list?: { id: string; name: string }
  /** The page itself. */
  children: ReactNode
}

export function Breadcrumbs({ list, children }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-small whitespace-nowrap">
        <li className="shrink-0">
          <Link to="/lists" className={linkClass}>
            Wishlists
          </Link>
        </li>
        <ChevronRight size={14} aria-hidden className="shrink-0 text-quiet/70" />
        {list && (
          <>
            <li className="min-w-0 truncate">
              <Link
                to="/lists/$listId"
                params={{ listId: list.id }}
                search={(search) => search}
                className={linkClass}
              >
                {list.name}
              </Link>
            </li>
            <ChevronRight size={14} aria-hidden className="shrink-0 text-quiet/70 max-sm:hidden" />
          </>
        )}
        <li
          aria-current="page"
          className={list ? 'truncate font-medium max-sm:hidden' : 'truncate font-medium'}
        >
          {children}
        </li>
      </ol>
    </nav>
  )
}
