import { Search, X } from 'lucide-react'
import type { ReactNode } from 'react'

import { cx } from '../../ui/classes.ts'
import { Kbd } from '../../ui/surfaces.tsx'

interface SearchBoxProps {
  hasText: boolean
  onClear: () => void
  className?: string
  /** The field itself. It covers the box and leaves room for the icons at both ends. */
  children: ReactNode
}

/** The search in the middle of the editor bar. It looks the same on both pages of a wishlist. */
export const SearchBox = ({ hasText, onClear, className, children }: SearchBoxProps) => (
  <div className={cx('relative lg:w-[clamp(16rem,27vw,30rem)] lg:shrink-0', className)}>
    <Search
      size={16}
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-quiet"
    />
    {children}
    {hasText ? (
      <button
        type="button"
        aria-label="Clear search"
        onClick={onClear}
        className="absolute top-1/2 right-0.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-quiet hover:text-ink pointer-coarse:size-10"
      >
        <X size={16} />
      </button>
    ) : (
      <Kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 max-lg:hidden">
        /
      </Kbd>
    )}
  </div>
)
