import { ChevronsUp } from 'lucide-react'

import { cx } from '../../ui/classes.ts'
import { Hint } from '../../ui/hint.tsx'
import { Kbd } from '../../ui/surfaces.tsx'
import type { RollEditor } from './use-roll-editor.ts'

/** Counts all perks as enhanced, beside the numbers that this changes. */
export function EnhancedSwitch({ editor }: { editor: RollEditor }) {
  const { showsEnhanced, toggleEnhanced } = editor
  return (
    <Hint
      side="top"
      text="Stats and perk texts as on a fully enhanced copy. DIM treats both versions as the same perk, so your rolls stay as they are."
    >
      <button
        type="button"
        aria-pressed={showsEnhanced}
        data-tone="Exotic"
        onClick={toggleEnhanced}
        className={cx(
          'flex h-7 items-center justify-center gap-1 rounded-md border text-note font-medium whitespace-nowrap transition-colors max-lg:h-11',
          showsEnhanced
            ? 'border-tone/45 bg-tone/12 text-tone'
            : 'text-quiet hover:border-ink/30 hover:bg-ink/5 hover:text-ink',
        )}
      >
        <ChevronsUp
          size={15}
          strokeWidth={2.5}
          aria-hidden
          className={cx(!showsEnhanced && 'opacity-70')}
        />
        Enhanced perks
        <Kbd className="ml-1 max-xl:hidden">H</Kbd>
      </button>
    </Hint>
  )
}
