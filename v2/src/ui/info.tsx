import { Popover } from '@base-ui/react/popover'
import type { ComponentProps, ReactNode } from 'react'

import { cx } from './classes.ts'
import { popupClass } from './popup.ts'

interface InfoProps extends Omit<ComponentProps<typeof Popover.Trigger>, 'className'> {
  /** What it is about, for screen readers. */
  about: string
  text: ReactNode
  side?: 'top' | 'bottom'
  className?: string
}

/**
 * Something that explains itself. A mouse only has to rest on it, a finger or the keyboard presses
 * it. Where that would be one more stop on every row of a table, `Hint` is enough.
 */
export function Info({ about, text, side = 'bottom', className, ...props }: InfoProps) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={250}
        className={cx('cursor-help! rounded-sm text-left', className)}
        {...props}
      />
      <Popover.Portal>
        <Popover.Positioner side={side} sideOffset={8} collisionPadding={12} className="z-60">
          <Popover.Popup
            // Keys of the page go on working, see `use-shortcut.ts`.
            data-info
            aria-label={about}
            // It should be read out, but not take the focus from somebody who only passes by.
            initialFocus={(by) => by === 'keyboard'}
            className={cx(
              popupClass,
              'max-w-[min(20rem,calc(100vw-1.5rem))] px-3 py-2 text-note text-pretty whitespace-pre-line',
            )}
          >
            {text}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
