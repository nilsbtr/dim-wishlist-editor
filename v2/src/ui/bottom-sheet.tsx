import { Drawer } from '@base-ui/react/drawer'
import type { ReactNode } from 'react'

import { cx } from './classes.ts'
import { backdropClass, floatClass } from './dialog.tsx'

interface BottomSheetProps {
  label: string
  className?: string
  /** What takes the keyboard when it opens, instead of its first button. */
  initialFocus?: () => HTMLElement | null
  children: ReactNode
}

/** Comes up from the lower edge of a small screen. Lies inside the root of a drawer. */
export const BottomSheet = ({ label, className, initialFocus, children }: BottomSheetProps) => (
  <Drawer.Portal>
    <Drawer.Backdrop className={backdropClass} />
    <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
      <Drawer.Popup
        aria-label={label}
        {...(initialFocus && { initialFocus })}
        className={cx(
          floatClass,
          'flex max-h-[88dvh] w-full max-w-xl translate-y-(--drawer-swipe-movement-y) flex-col rounded-t-2xl border-x-0 border-b-0 transition-transform duration-300 ease-out data-ending-style:translate-y-full data-starting-style:translate-y-full data-swiping:duration-0',
        )}
      >
        <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-ink/25" />
        <Drawer.Content
          className={cx(
            'min-h-0 overflow-y-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]',
            className,
          )}
        >
          {children}
        </Drawer.Content>
      </Drawer.Popup>
    </Drawer.Viewport>
  </Drawer.Portal>
)
