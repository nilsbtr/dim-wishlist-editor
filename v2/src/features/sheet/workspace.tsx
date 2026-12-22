import type { Armory } from '../../domain/armory.ts'
import type { CatalogWeapon } from '../../domain/dataset.ts'
import type { ExportOptions } from '../../domain/dim/serialize.ts'
import type { Roll } from '../../storage/db.ts'
import { Bench } from './bench.tsx'
import { Board } from './board.tsx'
import { Dock } from './dock.tsx'
import { PerkDetails } from './perk-details.tsx'
import { RollHead, RollList } from './roll-panel.tsx'
import { useRollEditor } from './use-roll-editor.ts'
import { useRollKeys } from './use-roll-keys.ts'

interface WorkspaceProps {
  armory: Armory
  weapon: CatalogWeapon
  rolls: Roll[]
  /** Rolls of duplicates that DIM gets for this weapon too. */
  shared: Roll[]
  /** How the wishlist is exported. */
  options: ExportOptions
  /** Perks to point out because they match the search. */
  wanted: number[]
  onChange: (rolls: Roll[], key?: string) => void
  /** The rolls at the time of the call, for actions that can come later. */
  current: () => Roll[]
}

/** The perks of one weapon and its rolls beside them, or in a drawer on small screens. */
export function Workspace({ wanted, ...props }: WorkspaceProps) {
  const editor = useRollEditor(props)
  useRollKeys(editor)
  return (
    <>
      <div className="flex min-h-0 grow gap-4 max-sm:gap-3">
        <div className="@container flex min-w-0 grow flex-col gap-3">
          <section
            aria-label="Perks"
            data-verdict={editor.active?.verdict}
            className="panel flex min-h-0 flex-col max-sm:border-0 max-sm:bg-transparent max-sm:bg-none max-sm:shadow-none"
          >
            <div className="min-h-0 fade-below p-4 max-sm:p-0 lg:overflow-y-auto">
              <Board editor={editor} wanted={wanted} />
            </div>
          </section>
          <section
            aria-label="Stats and test"
            className="panel shrink-0 px-4.5 py-3.5 max-lg:hidden"
          >
            <Bench editor={editor} />
          </section>
        </div>
        <section
          aria-label="Your rolls"
          className="panel flex w-88 shrink-0 flex-col self-start max-lg:hidden lg:max-h-full 2xl:w-100"
        >
          <RollHead editor={editor} className="px-4 py-3" />
          <div className="min-h-0 fade-below overflow-y-auto px-4 pb-4">
            <RollList editor={editor} />
          </div>
        </section>
      </div>
      <Dock editor={editor} />
      <PerkDetails editor={editor} />
    </>
  )
}
