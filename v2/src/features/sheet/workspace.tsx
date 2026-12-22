import { Drawer } from '@base-ui/react/drawer'
import { ChevronUp } from 'lucide-react'
import { useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { plural } from '../../domain/labels.ts'
import { chosenOptions } from '../../domain/roll.ts'
import type { Roll } from '../../storage/db.ts'
import { backdropClass } from '../../ui/dialog.tsx'
import { PerkIcon } from '../../ui/game-icon.tsx'
import { Board, iconLook } from './board.tsx'
import { PerkDetails } from './perk-details.tsx'
import { RollList } from './roll-panel.tsx'
import { Stats } from './stats.tsx'
import { type RollEditor, useRollEditor } from './use-roll-editor.ts'
import { useRollKeys } from './use-roll-keys.ts'

interface WorkspaceProps {
  armory: Armory
  weapon: CatalogWeapon
  rolls: Roll[]
  /** Perks to point out because they match the search. */
  wanted: number[]
  onChange: (rolls: Roll[], key?: string) => void
}

/** The perks of one weapon and its rolls beside them, or in a drawer on small screens. */
export function Workspace({ armory, weapon, rolls, wanted, onChange }: WorkspaceProps) {
  const editor = useRollEditor({ armory, weapon, rolls, onChange })
  useRollKeys(editor)
  return (
    <>
      <div className="flex min-h-0 grow gap-4">
        <section
          aria-label="Perks"
          className="panel min-h-0 min-w-0 grow p-4 max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none lg:overflow-y-auto"
        >
          <Board editor={editor} wanted={wanted} />
        </section>
        <div className="flex w-88 shrink-0 flex-col gap-4 max-lg:hidden 2xl:w-100 short:overflow-y-auto">
          <section
            aria-label="Your rolls"
            className="panel min-h-0 shrink overflow-y-auto px-4 pb-4 short:shrink-0"
          >
            <RollsHead editor={editor} />
            <RollList editor={editor} />
          </section>
          <section aria-label="Stats" className="panel shrink-0 px-4 py-3.5">
            <Stats stats={editor.stats} />
          </section>
        </div>
      </div>
      <Dock editor={editor} />
      <PerkDetails />
    </>
  )
}

const RollsHead = ({ editor: { rolls } }: { editor: RollEditor }) => (
  <div className="sticky top-0 z-2 -mx-4 flex items-baseline justify-between gap-3 bg-card px-4 pt-3 pb-2.5">
    <h2 className="font-semibold">Rolls</h2>
    <p className="truncate text-note text-quiet">
      {rolls.length > 1 ? 'DIM uses the first that matches' : 'What DIM should look for'}
    </p>
  </div>
)

/** The open roll at the bottom of a small screen. It pulls up to show all of them. */
function Dock({ editor }: { editor: RollEditor }) {
  const { active, rolls, columns, perks } = editor
  const [open, setOpen] = useState(false)
  const picks = columns.flatMap((column) =>
    chosenOptions(column, perks).map((option) => ({ column, option })),
  )
  return (
    <Drawer.Root open={open} onOpenChange={setOpen}>
      <Drawer.Trigger className="fixed inset-x-3 bottom-3 z-20 flex h-16 items-center gap-3 rounded-xl border bg-card px-4 text-left shadow-float lg:hidden">
        <span className="min-w-0 grow">
          <span className="block font-semibold">
            {active ? `Roll ${rolls.indexOf(active) + 1}` : 'New roll'}
          </span>
          <span className="block truncate text-note text-quiet">
            {active ? `${plural(rolls.length, 'roll')}, notes, stats` : 'Pick its first perk'}
          </span>
        </span>
        <span className="flex shrink-0 -space-x-1.5">
          {picks.slice(0, 6).map(({ column, option }) => (
            <PerkIcon
              key={`${column.socket}-${option.name}`}
              plug={option.plug}
              size="small"
              className="outline-2 outline-card"
              {...iconLook(column)}
            />
          ))}
        </span>
        <ChevronUp size={20} className="shrink-0 text-accent-ink" />
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className={backdropClass} />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
          <Drawer.Popup className="flex max-h-[88dvh] w-full max-w-xl translate-y-(--drawer-swipe-movement-y) flex-col rounded-t-2xl border-t bg-ground shadow-float transition-transform duration-300 ease-out outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full data-swiping:duration-0">
            <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-ink/25" />
            <Drawer.Content className="min-h-0 overflow-y-auto px-4 pt-1 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <Drawer.Title className="pt-2 pb-3 font-semibold">Rolls</Drawer.Title>
              <RollList
                editor={{
                  ...editor,
                  // Picking its perks happens behind the drawer.
                  startNew: () => {
                    editor.startNew()
                    setOpen(false)
                  },
                }}
              />
              <div className="mt-5 border-t pt-4">
                <Stats stats={editor.stats} />
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
