import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import type { ExportOptions } from '../../domain/dim/serialize.ts'
import type { Roll } from '../../storage/db.ts'
import type { RollsChange } from '../../storage/session.ts'
import { Bench } from './bench.tsx'
import { Board } from './board.tsx'
import { Dock } from './dock.tsx'
import { PerkDetails } from './perk-details.tsx'
import { RollLine } from './roll-line.tsx'
import { RollHead, RollList } from './roll-panel.tsx'
import { UnlikelySwitch } from './unlikely-switch.tsx'
import { useRollEditor } from './use-roll-editor.ts'
import { useRollKeys } from './use-roll-keys.ts'

interface WorkspaceProps {
  armory: Armory
  weapon: CatalogWeapon
  rolls: Roll[]
  /** The roll to open first. */
  start: Roll | undefined
  /** Rolls of duplicates that DIM gets for this weapon too. */
  shared: Roll[]
  /** How the wishlist is exported. */
  options: ExportOptions
  /** Otherwise everything that changes a roll is gone. */
  canEdit: boolean
  /** Perks to point out because they match the search. */
  wanted: number[]
  onChange: (change: RollsChange, key?: string) => void
}

/** Where the skip links lead to. */
export const PERKS = 'perks'
export const ROLLS = 'rolls'

/** The perks of one weapon and its rolls beside them, or in a drawer on small screens. */
export function Workspace({ wanted, ...props }: WorkspaceProps) {
  const editor = useRollEditor(props)
  useRollKeys(editor)
  return (
    <>
      <div className="relative flex min-h-0 grow gap-4 max-xl:gap-3">
        <div data-fit className="@container flex min-w-0 grow flex-col gap-3">
          <section
            id={PERKS}
            tabIndex={-1}
            aria-label="Perks"
            data-verdict={editor.active?.verdict}
            className="relative flex min-h-0 flex-col outline-none lg:panel"
          >
            <div
              data-scroller
              className="min-h-0 lg:fade-below lg:overflow-y-auto lg:p-3 xl:p-4 tight:py-2"
            >
              {/* Its size tells the line to the roll when something in it moves. */}
              <div>
                <Board editor={editor} wanted={wanted} />
              </div>
            </div>
            <UnlikelySwitch editor={editor} />
          </section>
          <section
            data-fit-below
            aria-label="Stats and test"
            className="relative panel shrink-0 px-3 py-3 max-md:hidden max-lg:px-4 max-lg:py-4 xl:px-4 xl:not-short:py-3.5 tight:py-2"
          >
            <Bench editor={editor} />
          </section>
        </div>
        <section
          id={ROLLS}
          tabIndex={-1}
          aria-label="Your rolls"
          className="panel flex shrink-0 flex-col self-start outline-none max-lg:hidden lg:max-h-full lg:w-76 xl:w-88 wide:w-100"
        >
          <RollHead editor={editor} className="px-3 py-3 xl:px-4" />
          {/* The room at the top is for the tag on the edge of a card. */}
          <div
            data-scroller
            className="-mt-3 min-h-0 fade-below overflow-y-auto px-3 pt-3 pb-4 xl:px-4"
          >
            <RollList editor={editor} />
          </div>
        </section>
        <RollLine editor={editor} />
      </div>
      <Dock editor={editor} />
      <PerkDetails editor={editor} />
    </>
  )
}
