import { Drawer } from '@base-ui/react/drawer'
import { ChevronUp } from 'lucide-react'
import { useState } from 'react'

import { mainPicks, picksOf } from '../../domain/roll.ts'
import { VerdictThumb } from '../../ui/badge.tsx'
import { buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { backdropClass, floatClass } from '../../ui/dialog.tsx'
import { Bench } from './bench.tsx'
import { PickSummary, RollHead, RollList } from './roll-panel.tsx'
import type { RollEditor } from './use-roll-editor.ts'

/** The open roll at the bottom of a small screen. It pulls up to show all of them. */
export function Dock({ editor }: { editor: RollEditor }) {
  const { active, rolls, columns, perks } = editor
  const [open, setOpen] = useState(false)
  const picks = mainPicks(picksOf(columns, perks)).slice(0, 3)
  return (
    <Drawer.Root open={open} onOpenChange={setOpen}>
      <Drawer.Trigger
        data-verdict={active?.verdict}
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 flex h-16 items-center gap-3 rounded-xl border bg-card px-4 text-left shadow-float lg:hidden"
      >
        {active && <VerdictThumb verdict={active.verdict} size={20} />}
        <span className="min-w-0 grow">
          <span className="block font-semibold whitespace-nowrap">
            {active ? `Roll ${rolls.indexOf(active) + 1}` : 'New roll'}
            {rolls.length > 1 && active && (
              <span className="font-normal text-quiet"> of {rolls.length}</span>
            )}
          </span>
          <span className="block truncate text-note text-quiet">
            {active ? active.usage || 'Notes and stats' : 'Pick its first perk'}
            <span className="sr-only">. Show rolls, notes and stats</span>
          </span>
        </span>
        <span aria-hidden className="flex shrink-0 gap-2.5">
          {picks.map((pick) => (
            <PickSummary key={pick.column.socket} {...pick} lit />
          ))}
        </span>
        <ChevronUp size={20} className="shrink-0 text-quiet" />
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className={backdropClass} />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
          <Drawer.Popup
            aria-label="Rolls"
            className={cx(
              floatClass,
              'flex max-h-[88dvh] w-full max-w-xl translate-y-(--drawer-swipe-movement-y) flex-col rounded-t-2xl border-x-0 border-b-0 transition-transform duration-300 ease-out data-ending-style:translate-y-full data-starting-style:translate-y-full data-swiping:duration-0',
            )}
          >
            <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-ink/25" />
            <Drawer.Content className="min-h-0 overflow-y-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <RollHead
                editor={{
                  ...editor,
                  // Picking its perks happens behind the drawer.
                  startNew: () => {
                    editor.startNew()
                    setOpen(false)
                  },
                }}
                className="-mx-4 bg-float px-4 py-3"
              >
                <Drawer.Close className={buttonClass({ look: 'primary', size: 'small' })}>
                  Done
                </Drawer.Close>
              </RollHead>
              <RollList editor={editor} />
              <div className="mt-5 border-t pt-4">
                <Bench editor={editor} />
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
