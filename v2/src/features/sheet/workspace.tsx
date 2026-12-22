import { Drawer } from '@base-ui/react/drawer'
import { ChevronUp } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import { plural } from '../../domain/labels.ts'
import { chosenOptions } from '../../domain/roll.ts'
import type { Roll } from '../../storage/db.ts'
import { cx } from '../../ui/classes.ts'
import { PerkLamp } from '../../ui/game-icon.tsx'
import { lampLook } from './board.tsx'
import { PerkDetails } from './perk-details.tsx'
import { RollList } from './roll-panel.tsx'
import { Stage } from './stage.tsx'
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
  onScroll: (top: number) => void
  /** Actions below the weapon's name. */
  children?: ReactNode
}

/** One weapon: its perks in the middle and its rolls beside them, or in a drawer on small screens. */
export function Workspace(props: WorkspaceProps) {
  const { armory, weapon, rolls, wanted, onChange, onScroll, children } = props
  const editor = useRollEditor({ armory, weapon, rolls, onChange })
  useRollKeys(editor)

  return (
    <>
      <main
        data-atmosphere={weapon.element ?? 'Kinetic'}
        data-verdict={editor.active?.verdict ?? 'good'}
        onScroll={({ currentTarget }) => onScroll(currentTarget.scrollTop)}
        className="@container relative min-h-0 overflow-y-auto [scrollbar-width:thin]"
      >
        <Stage editor={editor} wanted={wanted}>
          {children}
        </Stage>
      </main>
      <aside
        aria-label="Your rolls"
        className="relative mt-14 flex min-h-0 w-96 flex-col bg-deep max-lg:hidden 2xl:w-104"
      >
        <RollPanel editor={editor} pinned />
      </aside>
      <Dock editor={editor} />
      <PerkDetails />
    </>
  )
}

/** The stats stay in view beside the board. In the drawer they follow the rolls. */
function RollPanel({ editor, pinned }: { editor: RollEditor; pinned?: boolean }) {
  return (
    <>
      <div
        className={cx('px-4 pb-4', pinned && 'min-h-0 grow overflow-y-auto [scrollbar-width:thin]')}
      >
        <h2 className="pt-3 text-title font-extrabold font-stretch-expanded">Rolls</h2>
        <p className="pb-3 text-small text-quiet">
          {editor.rolls.length > 1
            ? 'DIM uses the first one that matches. Drag to reorder.'
            : 'What DIM should look for on this weapon.'}
        </p>
        <RollList editor={editor} />
      </div>
      <div className="border-t border-line px-4 py-3.5">
        <h2 className="sr-only">Stats</h2>
        <Stats stats={editor.stats} />
      </div>
    </>
  )
}

/** The open roll at the bottom of a small screen. It pulls up to show all of them. */
function Dock({ editor }: { editor: RollEditor }) {
  const { active, rolls, columns, perks } = editor
  const [open, setOpen] = useState(false)
  const picks = columns.flatMap((column) =>
    chosenOptions(column, perks).map((option) => ({ column, option })),
  )
  return (
    <Drawer.Root open={open} onOpenChange={setOpen}>
      <Drawer.Trigger className="fixed inset-x-2 bottom-2 z-20 flex h-16 items-center gap-3 rounded-xl bg-raised px-4 text-left shadow-float lg:hidden">
        <span className="min-w-0 grow">
          <span className="block font-bold font-stretch-105%">
            {active ? `Roll ${rolls.indexOf(active) + 1}` : 'New roll'}
          </span>
          <span className="block truncate text-note text-quiet">
            {active ? `${plural(rolls.length, 'roll')}, notes, stats` : 'Pick its first perk'}
          </span>
        </span>
        <span className="flex -space-x-2.5">
          {picks.slice(0, 6).map(({ column, option }) => (
            <PerkLamp
              key={`${column.socket}-${option.name}`}
              plug={option.plug}
              size="small"
              {...lampLook(column)}
            />
          ))}
        </span>
        <ChevronUp size={20} className="shrink-0 text-light" />
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-30 bg-deep opacity-[calc(0.8*(1-var(--drawer-swipe-progress)))] transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0" />
        <Drawer.Viewport className="fixed inset-0 z-30 flex items-end justify-center">
          <Drawer.Popup className="flex max-h-[88dvh] w-full max-w-xl translate-y-(--drawer-swipe-movement-y) flex-col rounded-t-2xl bg-ground shadow-float transition-transform duration-300 ease-out outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full data-swiping:duration-0">
            <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-ink/30" />
            <Drawer.Content className="min-h-0 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
              <Drawer.Title className="sr-only">Rolls</Drawer.Title>
              <RollPanel
                editor={{
                  ...editor,
                  // Picking its perks happens behind the drawer.
                  startNew: () => {
                    editor.startNew()
                    setOpen(false)
                  },
                }}
              />
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
