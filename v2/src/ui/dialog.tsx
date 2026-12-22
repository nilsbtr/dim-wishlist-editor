import { Dialog as Base } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

import { buttonClass } from './button.tsx'
import { cx } from './classes.ts'

export const backdropClass =
  'fixed inset-0 z-50 bg-black/55 backdrop-blur-xs transition-opacity duration-150 ' +
  'data-ending-style:opacity-0 data-starting-style:opacity-0'

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  /** Wide enough for more than a short form. */
  wide?: boolean
  children: ReactNode
}

/** A window above the page with a title, a close button and whatever is inside. */
export function Dialog({ open, onOpenChange, title, description, wide, children }: DialogProps) {
  return (
    <Base.Root open={open} onOpenChange={onOpenChange}>
      <Base.Portal>
        <Base.Backdrop className={backdropClass} />
        <Base.Viewport className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4">
          <Base.Popup
            className={cx(
              'relative w-full rounded-xl border bg-ground p-6 shadow-float outline-none max-sm:p-5',
              'transition duration-150 data-ending-style:scale-97 data-ending-style:opacity-0',
              'data-starting-style:scale-97 data-starting-style:opacity-0',
              wide ? 'max-w-xl' : 'max-w-md',
            )}
          >
            <Base.Title className="pr-8 text-lead font-semibold">{title}</Base.Title>
            {description && (
              <Base.Description className="mt-1 text-small text-pretty text-quiet">
                {description}
              </Base.Description>
            )}
            {children}
            <Base.Close
              aria-label="Close"
              className={buttonClass({ look: 'icon', size: 'small' }, 'absolute top-4 right-4')}
            >
              <X size={18} />
            </Base.Close>
          </Base.Popup>
        </Base.Viewport>
      </Base.Portal>
    </Base.Root>
  )
}

/** The buttons at the end of a window. */
export const DialogActions = ({ children }: { children: ReactNode }) => (
  <div className="mt-6 flex flex-wrap justify-end gap-2.5">{children}</div>
)
