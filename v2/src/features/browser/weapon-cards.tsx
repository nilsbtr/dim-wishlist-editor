import { useVirtualizer } from '@tanstack/react-virtual'
import { type KeyboardEvent, useRef } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { kindOf, shortReleaseName } from '../../domain/labels.ts'
import type { WeaponHit } from '../../domain/search.ts'
import { toWords } from '../../domain/text.ts'
import type { Sheets } from '../../storage/session.ts'
import { cx } from '../../ui/classes.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'
import { RollCount } from './rail.tsx'
import { useWidth } from '../../ui/use-width.ts'

const CARD_WIDTH = 288
const CARD_HEIGHT = 88
const GAP = 10

interface WeaponCardsProps {
  armory: Armory
  hits: WeaponHit[]
  query: string
  sheets: Sheets
  selected: number | undefined
  onOpen: (weapon: number) => void
}

/** Every weapon that matches, each in the color of its element. Only visible rows are rendered. */
export function WeaponCards(props: WeaponCardsProps) {
  'use no memo' // The virtualizer changes in place, which the React Compiler cannot see.
  const { armory, hits, query, sheets, selected, onOpen } = props
  const scroller = useRef<HTMLDivElement>(null)
  const [measure, width] = useWidth()
  const perRow = Math.max(1, Math.floor((width + GAP) / (CARD_WIDTH + GAP)))
  // oxlint-disable-next-line react/incompatible-library -- see above
  const rows = useVirtualizer({
    count: width > 0 ? Math.ceil(hits.length / perRow) : 0,
    getScrollElement: () => scroller.current,
    estimateSize: () => CARD_HEIGHT + GAP,
    overscan: 4,
  })

  const moveFocus = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowDown: perRow, ArrowUp: -perRow, ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = Number(event.currentTarget.dataset.index) + step
    if (next < 0 || next >= hits.length) return
    rows.scrollToIndex(Math.floor(next / perRow))
    requestAnimationFrame(() =>
      scroller.current?.querySelector<HTMLElement>(`[data-index="${next}"]`)?.focus(),
    )
  }

  return (
    <div
      ref={scroller}
      className="min-h-0 overflow-y-auto px-8 pt-1 pb-8 [scrollbar-width:thin] max-sm:px-4 lg:pl-0.5"
    >
      <div ref={measure} className="relative" style={{ height: rows.getTotalSize() }}>
        {rows.getVirtualItems().map(({ index: row, start }) => (
          <div
            key={row}
            className="absolute inset-x-0 grid"
            style={{
              top: start,
              height: CARD_HEIGHT,
              gap: GAP,
              gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))`,
            }}
          >
            {hits.slice(row * perRow, (row + 1) * perRow).map(({ weapon, perks }, column) => {
              const count = sheets.get(weapon.hash)?.length ?? 0
              return (
                <button
                  key={weapon.hash}
                  type="button"
                  data-index={row * perRow + column}
                  data-element={weapon.element ?? 'Kinetic'}
                  data-current={weapon.hash === selected || undefined}
                  onClick={() => onOpen(weapon.hash)}
                  onKeyDown={moveFocus}
                  className={cx(
                    'relative flex min-w-0 items-center gap-3.5 overflow-hidden rounded-lg px-3 text-left text-ink',
                    'bg-raised bg-linear-100 from-light/28 to-transparent to-65% outline-offset-0',
                    'transition-shadow hover:shadow-[0_0_0_1.5px_var(--light)] data-current:shadow-[0_0_0_2px_var(--light)]',
                  )}
                >
                  <span className="relative flex">
                    <WeaponIcon
                      icon={weapon.icon}
                      watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
                      className="size-16"
                    />
                    {count > 0 && <RollCount count={count} />}
                  </span>
                  <span className="min-w-0 grow">
                    <span className="line-clamp-2 leading-5 font-bold text-balance font-stretch-105%">
                      {weapon.name}
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-note text-quiet">
                      {describeHit(armory, weapon, perks, query)}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        ))}
      </div>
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
