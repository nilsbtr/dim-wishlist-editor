import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import type { Wishlist } from '../../storage/db.ts'
import { cx } from '../../ui/classes.ts'

const linkClass =
  'block truncate rounded-sm text-quiet transition-colors hover:text-ink pointer-coarse:py-3'

const Separator = ({ className }: { className: string }) => (
  <ChevronRight size={14} aria-hidden className={cx('shrink-0 text-quiet/70', className)} />
)

interface BreadcrumbsProps {
  list: Wishlist
  /** Set on the page of a weapon. */
  weapon?: string | undefined
  /** On phones the way back is only an arrow, because there are more buttons beside it. */
  isShort?: boolean
}

/** Shows that a link leads back, where there is no room for the way there. */
const BackArrow = () => (
  <ChevronLeft
    size={16}
    aria-hidden
    className="absolute top-1/2 left-0 -translate-y-1/2 sm:hidden"
  />
)

/** Where the player is, and the way back. A weapon leaves out what does not fit beside its name. */
export function Breadcrumbs({ list, weapon, isShort }: BreadcrumbsProps) {
  const top = weapon === undefined ? '' : 'max-sm:hidden lg:max-xl:hidden'
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-small whitespace-nowrap">
        <li className={cx('shrink-0', top)}>
          <Link
            to="/lists"
            className={cx(linkClass, isShort && 'max-sm:relative max-sm:h-11 max-sm:w-6')}
          >
            {isShort && <BackArrow />}
            <span className={isShort ? 'max-sm:sr-only' : undefined}>Wishlists</span>
          </Link>
        </li>
        <Separator className={isShort ? 'max-sm:hidden' : top} />
        {weapon === undefined ? (
          <>
            <li aria-current="page" className="min-w-0">
              <h1 title={list.description} className="truncate font-semibold">
                {list.name}
              </h1>
            </li>
          </>
        ) : (
          <>
            {/* A long name of the list makes room for the weapon. */}
            <li className="min-w-12 shrink-[9999]">
              {/* The search comes along, so its results are still there. */}
              <Link
                to="/lists/$listId"
                params={{ listId: list.id }}
                search={(search) => search}
                className={cx(linkClass, 'max-sm:relative max-sm:py-3 max-sm:pl-5')}
              >
                {/* Phones only show this one, so it says that it leads back. */}
                <BackArrow />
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
