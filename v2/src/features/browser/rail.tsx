import { Link } from '@tanstack/react-router'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Plus } from 'lucide-react'
import { useRef } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import type { Sheets } from '../../storage/session.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'

const ROW = 64

/** How many rolls a weapon has, on the corner of its icon. */
export const RollCount = ({ count }: { count: number }) => (
  <span className="absolute -right-1.5 -bottom-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-light px-1 text-note leading-none font-bold text-on-light">
    {count}
    <span className="sr-only"> {count === 1 ? 'roll' : 'rolls'} for</span>
  </span>
)

interface RailProps {
  armory: Armory
  weapons: CatalogWeapon[]
  sheets: Sheets
  selected: number
  onAdd: () => void
}

/** The weapons of this wishlist, always one click away. Names appear on wide screens. */
export function Rail({ armory, weapons, sheets, selected, onAdd }: RailProps) {
  'use no memo' // The virtualizer changes in place, which the React Compiler cannot see.
  const scroller = useRef<HTMLDivElement>(null)
  // oxlint-disable-next-line react/incompatible-library -- see above
  const rows = useVirtualizer({
    count: weapons.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    overscan: 6,
    initialOffset: Math.max(0, weapons.findIndex(({ hash }) => hash === selected) - 3) * ROW,
  })
  return (
    <nav
      aria-label="Weapons in this list"
      className="mt-14 flex min-h-0 w-20 flex-col bg-deep max-lg:hidden 2xl:w-60"
    >
      <button
        type="button"
        title="Add a weapon"
        onClick={onAdd}
        className="group flex h-17 shrink-0 items-center gap-3 px-4 text-small font-semibold text-quiet hover:text-ink"
      >
        <span className="grid size-12 place-items-center rounded-md border border-dashed border-line transition-colors group-hover:border-light group-hover:text-light">
          <Plus size={20} />
        </span>
        <span className="max-2xl:sr-only">Add a weapon</span>
      </button>
      <div ref={scroller} className="min-h-0 grow overflow-y-auto [scrollbar-width:none]">
        <ul className="relative" style={{ height: rows.getTotalSize() }}>
          {rows.getVirtualItems().map(({ index, start }) => {
            const { hash, name, element, icon, watermark } = weapons[index]!
            const count = sheets.get(hash)?.length ?? 0
            return (
              <li key={hash} className="absolute inset-x-0" style={{ top: start, height: ROW }}>
                <Link
                  from="/lists/$listId"
                  to="."
                  search={(previous) => ({ ...previous, weapon: hash })}
                  data-current={hash === selected || undefined}
                  title={name}
                  data-element={element ?? 'Kinetic'}
                  className="group flex h-full items-center gap-3 px-4 text-ink -outline-offset-2 data-current:bg-linear-90 data-current:from-light/35 data-current:to-transparent"
                >
                  <span className="relative flex">
                    <WeaponIcon
                      icon={icon}
                      watermark={armory.catalog.watermarks[watermark ?? -1]}
                      className="size-12 transition-shadow group-hover:shadow-[0_0_0_2px_var(--light)] group-data-current:shadow-[0_0_0_2px_var(--light)]"
                    />
                    <RollCount count={count} />
                  </span>
                  <span className="line-clamp-2 text-small leading-4.5 font-semibold font-stretch-90% max-2xl:sr-only">
                    {name}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}
