import { Eye, EyeOff } from 'lucide-react'

import { plural } from '../../domain/labels.ts'
import { cx } from '../../ui/classes.ts'
import type { RollEditor } from './use-roll-editor.ts'

/**
 * Brings in the perks that most likely never drop. Lies on the lower edge of the board, where it
 * takes no room from the perks and stays in view while they scroll.
 */
export function UnlikelySwitch({ editor }: { editor: RollEditor }) {
  const { columns, showsUnlikely, setShowsUnlikely } = editor
  const count = columns.flatMap(({ options }) => options).filter((o) => o.status === 'unlikely')
  if (count.length === 0) return null
  const Icon = showsUnlikely ? EyeOff : Eye
  return (
    <button
      type="button"
      aria-expanded={showsUnlikely}
      onClick={() => setShowsUnlikely(!showsUnlikely)}
      className={cx(
        'flex h-11 items-center gap-2 self-start rounded-full border bg-card px-3.5 text-note font-medium text-quiet transition-colors hover:border-ink/40 hover:text-ink max-lg:mt-3',
        'lg:absolute lg:right-4 lg:-bottom-3 lg:z-4 lg:h-6 lg:gap-1.5 lg:px-2.5 pointer-coarse:lg:after:absolute pointer-coarse:lg:after:-inset-2.5',
      )}
    >
      <Icon size={14} aria-hidden />
      {showsUnlikely ? 'Hide' : 'Show'} {plural(count.length, 'unlikely perk')}
    </button>
  )
}
