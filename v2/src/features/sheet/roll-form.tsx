import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { useId } from 'react'

import type { Roll } from '../../storage/db.ts'
import { cx } from '../../ui/classes.ts'

const USAGES = ['PvE', 'PvP']
const field =
  'min-h-9 w-full rounded-md bg-ink/7 px-3 py-2 text-small leading-5 placeholder:text-quiet'
const choice =
  'flex h-9 grow items-center justify-center gap-2 rounded-md bg-ink/7 px-3 text-small text-quiet ' +
  'transition-colors hover:text-ink data-pressed:bg-light data-pressed:font-semibold data-pressed:text-on-light'

interface RollFormProps {
  roll: Roll
  onChange: (changes: Partial<Roll>, key?: string) => void
}

/** Whether DIM marks the roll with a thumbs-up or a thumbs-down. */
export function VerdictSwitch({ roll, onChange }: RollFormProps) {
  return (
    <ToggleGroup
      aria-label="Verdict"
      value={[roll.verdict]}
      onValueChange={([verdict]) => verdict && onChange({ verdict })}
      className="flex grow gap-1.5"
    >
      <Toggle value="good" className={choice}>
        <ThumbsUp size={16} /> Good
      </Toggle>
      <Toggle value="trash" className={choice}>
        <ThumbsDown size={16} /> Trash
      </Toggle>
    </ToggleGroup>
  )
}

/** What the roll is for, and notes. */
export function RollForm({ roll, onChange }: RollFormProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-[1fr_1fr] gap-1.5">
        <ToggleGroup
          aria-label="Usage"
          value={[roll.usage]}
          onValueChange={([usage]) => onChange({ usage: usage ?? '' })}
          className="flex gap-1.5"
        >
          {USAGES.map((usage) => (
            <Toggle key={usage} value={usage} className={choice}>
              {usage}
            </Toggle>
          ))}
        </ToggleGroup>
        <input
          aria-label="Other usage"
          placeholder="Other use"
          maxLength={40}
          value={USAGES.includes(roll.usage) ? '' : roll.usage}
          onChange={({ target }) => onChange({ usage: target.value }, `usage:${roll.id}`)}
          className={field}
        />
      </div>

      <label htmlFor={id} className="sr-only">
        Notes
      </label>
      <textarea
        id={id}
        rows={1}
        placeholder="Notes, shown in DIM"
        value={roll.notes}
        onChange={({ target }) => onChange({ notes: target.value }, `notes:${roll.id}`)}
        className={cx(field, 'field-sizing-content max-h-40 resize-none')}
      />
    </div>
  )
}
