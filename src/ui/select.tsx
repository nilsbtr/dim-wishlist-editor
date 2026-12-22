import { Select as Base } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'

import { cx } from './classes.ts'
import { fieldClass, popupClass } from './popup.ts'

interface SelectProps<T extends string> {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  className?: string
}

export function Select<T extends string>(props: SelectProps<T>) {
  const { label, value, options, onChange, className } = props
  return (
    <Base.Root
      items={options}
      value={value}
      onValueChange={(next) => next !== null && onChange(next)}
    >
      <Base.Trigger
        aria-label={label}
        className={cx(
          fieldClass,
          'flex h-9 items-center justify-between gap-2 pointer-coarse:h-11',
          className,
        )}
      >
        <Base.Value className="truncate" />
        <Base.Icon className="text-quiet">
          <ChevronDown size={16} />
        </Base.Icon>
      </Base.Trigger>
      <Base.Portal>
        <Base.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-60 outline-none">
          <Base.Popup
            className={cx(popupClass, 'min-w-(--anchor-width) max-w-(--available-width)')}
          >
            <Base.List className="max-h-[min(24rem,var(--available-height))] scroll-py-1 overflow-y-auto py-1">
              {options.map((option) => (
                <Base.Item
                  key={option.value}
                  value={option.value}
                  className="mx-1 grid min-h-8.5 pointer-coarse:min-h-11 grid-cols-[1fr_auto] items-center gap-3 rounded-md pr-2 pl-2.5 text-small outline-none select-none data-highlighted:bg-ink/8 data-selected:font-medium data-selected:text-accent-ink"
                >
                  <Base.ItemText>{option.label}</Base.ItemText>
                  <Base.ItemIndicator>
                    <Check size={15} />
                  </Base.ItemIndicator>
                </Base.Item>
              ))}
            </Base.List>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  )
}
