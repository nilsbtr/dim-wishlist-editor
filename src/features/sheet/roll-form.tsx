import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { type KeyboardEvent, useId } from 'react'

import { LIMITS } from '../../domain/sharing/limits.ts'
import type { Roll } from '../../storage/db.ts'
import { USAGES } from '../../ui/badge.tsx'
import { cx } from '../../ui/classes.ts'
import { fieldClass } from '../../ui/popup.ts'
import { Segmented } from '../../ui/segmented.tsx'

const choice =
  'flex h-9 grow items-center justify-center gap-2 rounded-md border bg-ink/4 px-3 text-small font-medium pointer-coarse:h-11 ' +
  'text-quiet transition-colors hover:border-ink/30 hover:text-ink '

interface RollFormProps {
  roll: Roll
  onChange: (changes: Partial<Roll>, key?: string) => void
}

/** Whether DIM marks the roll with a thumbs-up or a thumbs-down. */
export function VerdictSwitch({ roll, onChange }: RollFormProps) {
  return (
    <Segmented
      label="Verdict"
      value={roll.verdict}
      onChange={(verdict) => onChange({ verdict })}
      className="grow"
      options={[
        {
          value: 'good',
          pressed: 'data-pressed:bg-good/10 data-pressed:text-good',
          label: (
            <>
              <ThumbsUp size={16} aria-hidden /> Good
            </>
          ),
        },
        {
          value: 'trash',
          pressed: 'data-pressed:bg-trash/10 data-pressed:text-trash',
          label: (
            <>
              <ThumbsDown size={16} aria-hidden /> Trash
            </>
          ),
        },
      ]}
    />
  )
}

/** Keys of the page are letters in a field. Escape gives them back, and the drawer stays open. */
function leaveField(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'Escape') return
  event.stopPropagation()
  event.currentTarget.closest<HTMLElement>('[data-open-roll]')?.focus({ preventScroll: true })
}

/** What the roll is for, and notes. */
export function RollForm({ roll, onChange }: RollFormProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-[1fr_1fr] gap-1.5">
        <ToggleGroup
          aria-label="Use"
          value={[roll.usage]}
          onValueChange={([usage]) => onChange({ usage: usage ?? '' })}
          className="flex gap-1.5"
        >
          {USAGES.map((usage) => (
            <Toggle
              key={usage}
              value={usage}
              data-tone={usage}
              className={`${choice} data-pressed:border-tone/60 data-pressed:tinted data-pressed:text-tone`}
            >
              {usage}
            </Toggle>
          ))}
        </ToggleGroup>
        <input
          aria-label="Other use"
          placeholder="Other use"
          maxLength={40}
          onKeyDown={leaveField}
          value={USAGES.includes(roll.usage) ? '' : roll.usage}
          onChange={({ target }) => onChange({ usage: target.value }, `usage:${roll.id}`)}
          className={cx(fieldClass, 'h-9 pointer-coarse:h-11')}
        />
      </div>

      <label htmlFor={id} className="sr-only">
        Notes
      </label>
      <textarea
        id={id}
        rows={1}
        onKeyDown={leaveField}
        placeholder="Notes, shown in DIM"
        maxLength={LIMITS.notes}
        value={roll.notes}
        onChange={({ target }) => onChange({ notes: target.value }, `notes:${roll.id}`)}
        className={cx(
          fieldClass,
          'field-sizing-content min-h-9 resize-none py-1.75 leading-5',
          // Long notes step back until somebody works on them.
          'max-h-22 focus:max-h-60 not-focus:overflow-hidden not-focus:fade-lines',
        )}
      />
    </div>
  )
}
