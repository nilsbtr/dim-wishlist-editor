import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { useId } from 'react'

import type { Roll } from '../../storage/db.ts'
import { cx } from '../../ui/classes.ts'

const USAGES = ['PvE', 'PvP']
const field =
  'min-h-8 rounded-md border border-line bg-raised px-2.5 py-1.5 text-small leading-4.5 placeholder:text-quiet'
const segment =
  'h-8 px-3 text-small first:rounded-l-md last:rounded-r-md border border-line not-first:-ml-px hover:bg-ink/6'

interface RollFormProps {
  roll: Roll
  onChange: (changes: Partial<Roll>, key?: string) => void
}

/** Everything about a roll except its perks. */
export function RollForm({ roll, onChange }: RollFormProps) {
  const id = useId()
  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
      <ToggleGroup
        aria-label="Verdict"
        value={[roll.verdict]}
        onValueChange={([verdict]) => verdict && onChange({ verdict: verdict })}
        className="flex"
      >
        <Toggle
          value="good"
          className={cx(
            segment,
            'data-pressed:border-good-disc data-pressed:bg-good-disc/20 data-pressed:font-semibold',
          )}
        >
          Good
        </Toggle>
        <Toggle
          value="trash"
          className={cx(
            segment,
            'data-pressed:border-trash-disc data-pressed:bg-trash-disc/20 data-pressed:font-semibold',
          )}
        >
          Trash
        </Toggle>
      </ToggleGroup>

      <div className="flex">
        <ToggleGroup
          aria-label="Usage"
          value={[roll.usage]}
          onValueChange={([usage]) => onChange({ usage: usage ?? '' })}
          className="flex [&>:last-child]:rounded-r-none"
        >
          {USAGES.map((usage) => (
            <Toggle
              key={usage}
              value={usage}
              className={cx(
                segment,
                'data-pressed:bg-ink data-pressed:font-semibold data-pressed:text-ground',
              )}
            >
              {usage}
            </Toggle>
          ))}
        </ToggleGroup>
        <input
          aria-label="Other usage"
          placeholder="Other"
          maxLength={40}
          value={USAGES.includes(roll.usage) ? '' : roll.usage}
          onChange={({ target }) => onChange({ usage: target.value }, `usage:${roll.id}`)}
          className={cx(field, '-ml-px w-24 rounded-l-none')}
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
        className={cx(field, 'field-sizing-content max-h-40 min-w-56 flex-1 resize-none')}
      />
    </div>
  )
}
