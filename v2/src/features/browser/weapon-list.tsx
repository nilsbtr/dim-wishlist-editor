import { Link } from '@tanstack/react-router'
import { useVirtualizer } from '@tanstack/react-virtual'
import { type KeyboardEvent, useEffect, useRef } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { kindOf, shortReleaseName } from '../../domain/labels.ts'
import type { WeaponHit } from '../../domain/search.ts'
import { toWords } from '../../domain/text.ts'
import type { Sheets } from '../../storage/session.ts'
import { cx } from '../../ui/classes.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'

const ROW = 56

interface WeaponListProps {
  armory: Armory
  hits: WeaponHit[]
  query: string
  sheets: Sheets
  selected: number | undefined
}

/** Every weapon that matches the search. Only the visible rows are on the page. */
export function WeaponList({ armory, hits, query, sheets, selected }: WeaponListProps) {
  'use no memo' // The virtualizer changes in place, which the React Compiler cannot see.
  const scroller = useRef<HTMLDivElement>(null)
  // oxlint-disable-next-line react/incompatible-library -- see above
  const rows = useVirtualizer({
    count: hits.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    overscan: 8,
    getItemKey: (index) => hits[index]!.weapon.hash,
  })

  // Bring the open weapon into view when a page starts with one, but never while scrolling.
  const start = useRef(true)
  useEffect(() => {
    const index = start.current ? hits.findIndex(({ weapon }) => weapon.hash === selected) : -1
    start.current = false
    if (index > 0) rows.scrollToIndex(index, { align: 'center' })
  })

  const moveFocus = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    const current = (event.target as HTMLElement).closest<HTMLElement>('[data-index]')
    if (!step || !current) return
    event.preventDefault()
    const next = Math.min(Math.max(Number(current.dataset.index) + step, 0), hits.length - 1)
    rows.scrollToIndex(next)
    requestAnimationFrame(() =>
      scroller.current?.querySelector<HTMLElement>(`[data-index="${next}"] a`)?.focus(),
    )
  }

  return (
    <div ref={scroller} className="min-h-0 grow overflow-y-auto [scrollbar-width:thin]">
      <ul className="relative" style={{ height: rows.getTotalSize() }} aria-label="Weapons">
        {rows.getVirtualItems().map(({ index, start: top, key }) => {
          const { weapon, perks } = hits[index]!
          const count = sheets.get(weapon.hash)?.length ?? 0
          const current = weapon.hash === selected
          return (
            <li
              key={key}
              data-index={index}
              aria-setsize={hits.length}
              aria-posinset={index + 1}
              className="absolute inset-x-0"
              style={{ height: ROW, top }}
            >
              <Link
                from="/lists/$listId"
                to="."
                search={(previous) => ({ ...previous, weapon: weapon.hash })}
                aria-current={current}
                onKeyDown={moveFocus}
                className={cx(
                  'flex h-full items-center gap-3 px-4 -outline-offset-2',
                  current ? 'bg-raised' : 'hover:bg-raised/50',
                )}
              >
                <WeaponIcon
                  icon={weapon.icon}
                  watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
                  className="size-10"
                />
                <span className="min-w-0 grow">
                  <span className={cx('block truncate', current && 'font-semibold')}>
                    {weapon.name}
                  </span>
                  <span className="block truncate text-note text-quiet">
                    {describeHit(armory, weapon, perks, query)}
                  </span>
                </span>
                {count > 0 && (
                  <span className="text-small font-semibold">
                    {count}
                    <span className="sr-only"> rolls</span>
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Says which perks matched, unless the player typed their full names. */
function describeHit(armory: Armory, weapon: CatalogWeapon, perks: number[], query: string) {
  const names = [...new Set(perks.map((perk) => armory.plug(perk)!.name))].join(', ')
  const typed = toWords(query)
  if (toWords(names).some((word) => !typed.includes(word))) return names
  // Look-alikes come first: the picture already shows the release. Holofoils share their name with
  // the normal version, Adepts do not.
  const special = weapon.tags?.includes('holofoil') && 'holofoil'
  const origin = armory.distinction(weapon.hash) ?? shortReleaseName(weapon.release)
  return [kindOf(weapon), origin, special].filter(Boolean).join(', ')
}
