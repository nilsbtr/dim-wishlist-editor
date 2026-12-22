import { ChevronsUp } from 'lucide-react'

import { cx } from '../../ui/classes.ts'
import { Hint } from '../../ui/hint.tsx'
import { Kbd } from '../../ui/surfaces.tsx'
import { inColumn, statSwitchClass } from './stat-switch.ts'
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
        className={statSwitchClass(showsEnhanced)}
      >
        <ChevronsUp
          size={15}
          strokeWidth={2.5}
          aria-hidden
          className={cx(inColumn.icon, !showsEnhanced && 'opacity-70')}
        />
        Enhanced perks
        <Kbd className={inColumn.key}>H</Kbd>
      </button>
    </Hint>
  )
}
