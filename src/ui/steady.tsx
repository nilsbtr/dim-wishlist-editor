import type { ReactNode } from 'react'

import { cx } from './classes.ts'

interface SteadyProps {
  /** The largest that the content can get. Nobody sees or hears it, but it keeps the room. */
  largest: ReactNode
  /** Screen readers announce changes. */
  isLive?: boolean
  className?: string
  children: ReactNode
}

/** Content that can change without moving anything around it. */
export const Steady = ({ largest, isLive, className, children }: SteadyProps) => (
  <div className={cx('grid items-center *:[grid-area:1/1]', className)}>
    <div aria-hidden className="invisible">
      {largest}
    </div>
    <div aria-live={isLive ? 'polite' : undefined}>{children}</div>
  </div>
)
