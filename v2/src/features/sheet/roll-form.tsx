import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { useId } from 'react'

import type { Roll } from '../../storage/db.ts'
import { USAGES } from '../../ui/badge.tsx'
import { cx } from '../../ui/classes.ts'
import { fieldClass } from '../../ui/popup.ts'

const choice =
  'flex h-9 grow items-center justify-center gap-2 rounded-md border bg-ink/4 px-3 text-small font-medium ' +
  'text-quiet transition-colors hover:border-ink/30 hover:text-ink '
/** Two buttons in one frame, because one of them is always on. */
const half =
  'flex h-8 grow items-center justify-center gap-2 rounded-[0.3rem] px-2 text-small font-medium ' +
  'text-quiet transition-colors hover:text-ink '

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
      className="flex grow rounded-md border bg-ink/4 p-0.75"
    >
      <Toggle value="good" className={`${half} data-pressed:bg-good/10 data-pressed:text-good`}>
        <ThumbsUp size={16} /> Good
      </Toggle>
      <Toggle value="trash" className={`${half} data-pressed:bg-trash/10 data-pressed:text-trash`}>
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
            <Toggle
              key={usage}
              value={usage}
              data-tone={usage}
              className={`${choice} data-pressed:border-tone/60 data-pressed:bg-tone/14 data-pressed:text-tone`}
            >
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
          className={cx(fieldClass, 'h-9')}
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
        className={cx(
          fieldClass,
          'field-sizing-content min-h-9 resize-none py-1.75 leading-5',
          // Long notes step back until somebody works on them.
          'max-h-22 focus:max-h-60 not-focus:overflow-hidden not-focus:mask-b-from-3rem not-focus:mask-b-to-5.5rem',
        )}
      />
    </div>
  )
}
