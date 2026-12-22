import { Tooltip } from '@base-ui/react/tooltip'
import type { ReactElement, ReactNode } from 'react'

import { cx } from './classes.ts'
import { popupClass } from './popup.ts'

interface HintProps {
  text: ReactNode
  className?: string
  side?: 'top' | 'right' | 'bottom'
  /** The element that shows the hint while the pointer is on it. */
  children: ReactElement
}

/** A short explanation next to an icon or a badge. */
export function Hint({ text, side = 'bottom', className, children }: HintProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger delay={250} render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner side={side} sideOffset={8} className="z-60">
          <Tooltip.Popup
            className={cx(popupClass, 'max-w-72 px-3 py-2 text-note text-pretty', className)}
          >
            {text}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
