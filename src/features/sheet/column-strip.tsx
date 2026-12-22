import { type RefObject, useEffect, useState } from 'react'

import type { PerkColumn } from '../../domain/armory.ts'
import { cx } from '../../ui/classes.ts'
import { scrollTo } from '../../ui/scroll.ts'

interface ColumnStripProps {
  board: RefObject<HTMLElement | null>
  /** With how many perks are chosen in each. */
  columns: (Pick<PerkColumn, 'socket' | 'label'> & { picked: number })[]
}

/** Where not all columns fit side by side: what each of them holds, and a quick way there. */
export function ColumnStrip({ board, columns }: ColumnStripProps) {
  /** The columns in view. The first of them counts as the current one. */
  const [visible, setVisible] = useState<ReadonlySet<number>>(new Set())
  /** The last ones cannot scroll up all the way, so a jump counts until the player scrolls. */
  const [jumped, setJumped] = useState<number>()
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        setVisible((current) => {
          const next = new Set(current)
          for (const { target, isIntersecting } of entries) {
            const socket = Number((target as HTMLElement).dataset.column)
            if (isIntersecting) next.add(socket)
            else next.delete(socket)
          }
          return next
        }),
      // What lies below the bars at the top and in the upper half.
      { rootMargin: '-120px 0px -45% 0px' },
    )
    for (const column of board.current?.querySelectorAll('[data-column]') ?? [])
      observer.observe(column)
    const forget = () => setJumped(undefined)
    window.addEventListener('wheel', forget, { passive: true })
    window.addEventListener('touchmove', forget, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('wheel', forget)
      window.removeEventListener('touchmove', forget)
    }
  }, [board])
  const current = jumped ?? columns.find(({ socket }) => visible.has(socket))?.socket

  return (
    <nav
      data-strip
      aria-label="Perk columns"
      className="sticky top-12.25 z-10 -mx-3 mb-3 border-b bg-ground/94 px-3 backdrop-blur-sm sm:-mx-4 sm:px-4 lg:-top-3 lg:-mt-3 lg:bg-[color-mix(in_oklab,var(--card)_94%,transparent)] xl:-top-4 xl:-mt-4 tight:-top-2 tight:-mt-2"
    >
      <ul className="flex overflow-x-auto [scrollbar-width:none]">
        {columns.map(({ socket, label, picked }) => (
          <li key={socket} className="grow basis-0">
            <button
              type="button"
              aria-current={current === socket ? 'true' : undefined}
              onClick={() => {
                const column = board.current?.querySelector<HTMLElement>(
                  `[data-column="${socket}"]`,
                )
                setJumped(socket)
                scrollTo(column, 'start')
                column?.focus({ preventScroll: true })
              }}
              className={cx(
                'relative flex h-11 w-full items-center justify-center gap-1.5 px-2 text-note font-medium whitespace-nowrap -outline-offset-2 transition-colors',
                'after:absolute after:inset-x-1.5 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors',
                current === socket ? 'text-ink after:bg-ink' : 'text-quiet hover:text-ink',
              )}
            >
              {label.replace(' Trait', '')}
              {picked > 0 && (
                <span className="font-semibold text-accent-ink tabular-nums">
                  {picked}
                  <span className="sr-only"> picked</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
