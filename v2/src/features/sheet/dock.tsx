import { Drawer } from '@base-ui/react/drawer'
import { ChevronUp, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { flushSync } from 'react-dom'

import { picksOf, titleOfPicks } from '../../domain/roll.ts'
import { isForAll } from '../../domain/roll-filter.ts'
import { Count, VerdictThumb } from '../../ui/badge.tsx'
import { BottomSheet } from '../../ui/bottom-sheet.tsx'
import { buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { isSmallScreen } from '../../ui/screen.ts'
import { Segmented } from '../../ui/segmented.tsx'
import { Bench } from './bench.tsx'
import { keepFocus, RollHead, RollList } from './roll-panel.tsx'
import type { RollEditor } from './use-roll-editor.ts'

/** The open roll at the bottom of a small screen. It pulls up to show all of them. */
export function Dock({ editor }: { editor: RollEditor }) {
  const { active, rolls, columns, perks, problems, test } = editor
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'rolls' | 'stats'>('rolls')
  // The key for it works here too, where the copy drops inside the drawer.
  const [drop, setDrop] = useState(test.run?.id)
  if (drop !== test.run?.id) {
    setDrop(test.run?.id)
    if (test.run && isSmallScreen()) {
      setOpen(true)
      setTab('stats')
    }
  }
  const index = active ? rolls.indexOf(active) : -1
  const problem = problems[index]
  const state =
    problem?.coveredBy !== undefined
      ? `Roll ${problem.coveredBy + 1} comes first and covers it`
      : problem
        ? 'Has a perk this weapon lacks'
        : active && isForAll(active)
          ? `Marks every copy as ${active.verdict}`
          : undefined
  const result = !test.settled
    ? undefined
    : !test.match
      ? 'Test drop: unmarked'
      : `Test drop: thumbs-${test.match.roll.verdict === 'good' ? 'up' : 'down'}`

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        // Without its reels nobody would ever learn what the copy is.
        if (!next && test.run && !test.settled) test.close()
      }}
    >
      <Drawer.Trigger
        data-verdict={active?.verdict}
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 flex h-16 items-center gap-3 rounded-xl border bg-card px-4 text-left shadow-float lg:hidden"
      >
        {active && <VerdictThumb verdict={active.verdict} size={20} />}
        <span className="min-w-0 grow">
          <span className="block font-semibold whitespace-nowrap">
            {active ? `Roll ${index + 1}` : 'New roll'}
            {rolls.length > 1 && active && (
              <span className="font-normal text-quiet"> of {rolls.length}</span>
            )}
          </span>
          <span
            className={cx(
              'flex items-center gap-1.5 text-note',
              state ? 'text-warn' : 'text-quiet',
            )}
          >
            {state && <TriangleAlert size={14} aria-hidden className="shrink-0" />}
            <span className="truncate">
              {state ??
                result ??
                (active ? titleOfPicks(picksOf(columns, perks)) : 'Tap a perk to start it')}
            </span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-small font-semibold">
          Rolls and stats
          <ChevronUp size={18} aria-hidden className="text-quiet" />
        </span>
      </Drawer.Trigger>
      <BottomSheet label="Rolls">
        <div className="sticky top-0 z-4 -mx-4 flex items-center gap-2.5 bg-float px-4 py-3">
          <Segmented
            label="Show"
            value={tab}
            onChange={setTab}
            className="min-w-0 grow"
            options={[
              {
                value: 'rolls',
                label: <>Rolls {rolls.length > 0 && <Count>{rolls.length}</Count>}</>,
              },
              { value: 'stats', label: 'Stats and test' },
            ]}
          />
          <Drawer.Close className={buttonClass({ look: 'primary' }, 'h-11')}>Done</Drawer.Close>
        </div>
        {tab === 'rolls' ? (
          <>
            <RollHead
              editor={{
                ...editor,
                // Picking its perks happens behind the drawer.
                startNew: () => {
                  editor.startNew()
                  setOpen(false)
                },
              }}
              className="pb-3"
            />
            <RollList editor={editor} />
          </>
        ) : (
          <div className="pt-2">
            <Bench
              editor={{
                ...editor,
                // The roll is on the other tab.
                select: (id) => {
                  flushSync(() => {
                    editor.select(id)
                    setTab('rolls')
                  })
                  keepFocus()
                },
              }}
            />
          </div>
        )}
      </BottomSheet>
    </Drawer.Root>
  )
}
