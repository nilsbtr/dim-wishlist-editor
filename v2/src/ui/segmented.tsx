import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import type { ReactNode } from 'react'

import { cx } from './classes.ts'

interface Segment<T extends string> {
  value: T
  label: ReactNode
  /** How it looks while it is on. Amber, unless its meaning has a color of its own. */
  pressed?: string
}

interface SegmentedProps<T extends string> {
  label: string
  value: T
  options: Segment<T>[]
  onChange: (value: T) => void
  className?: string
}

/** Two or three choices in one frame, because one of them is always on. */
export function Segmented<T extends string>(props: SegmentedProps<T>) {
  const { label, value, options, onChange, className } = props
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={([next]) => next && onChange(next)}
      className={cx('flex rounded-md border bg-ink/4 p-0.75', className)}
    >
      {options.map(
        ({ pressed = 'data-pressed:bg-accent/16 data-pressed:text-accent-ink', ...option }) => (
          <Toggle
            key={option.value}
            value={option.value}
            className={cx(
              'flex h-8 min-w-0 flex-1 items-center justify-center gap-2 rounded-[0.3rem] px-2 text-small font-medium whitespace-nowrap text-quiet transition-colors hover:text-ink pointer-coarse:h-9.5',
              pressed,
            )}
          >
            {option.label}
          </Toggle>
        ),
      )}
    </ToggleGroup>
  )
}
