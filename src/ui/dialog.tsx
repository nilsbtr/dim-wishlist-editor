import { AlertDialog } from '@base-ui/react/alert-dialog'
import { Dialog as Base } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { type ReactNode, useRef } from 'react'

import { buttonClass } from './button.tsx'
import { cx } from './classes.ts'

export const backdropClass =
  'fixed inset-0 z-50 bg-black/55 backdrop-blur-xs transition-opacity duration-150 ' +
  'data-ending-style:opacity-0 data-starting-style:opacity-0'

/** The surface of everything that opens above the page: windows, drawers and the quick search. */
export const floatClass =
  'border bg-float shadow-float outline-none inset-shadow-[0_1px_0_light-dark(transparent,rgb(255_255_255/0.06))]'

/** Where typing or the arrow keys should start: a text field, or the choice that is on. */
const START =
  'input:not([type="file"]:not([data-start]), [type="checkbox"], [readonly]), [aria-pressed="true"]'

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  /** Wide enough for more than a short form. */
  wide?: boolean
  /** Asks before something is lost. It closes only through its buttons. */
  alert?: boolean
  children: ReactNode
}

/**
 * A window above the page. Its title and the buttons at its end stay in view, whatever is between
 * them scrolls.
 */
export function Dialog(props: DialogProps) {
  const { open, onOpenChange, title, description, wide, alert, children } = props
  const Root = alert ? AlertDialog.Root : Base.Root
  const popup = useRef<HTMLDivElement>(null)
  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <Base.Portal>
        <Base.Backdrop className={backdropClass} />
        <Base.Viewport className="fixed inset-0 z-50 grid place-items-center p-4 max-sm:p-3">
          <Base.Popup
            ref={popup}
            initialFocus={(openedBy) =>
              // The first button of an alert is the safe one. On a phone a field would open the
              // keyboard, which covers half of the window.
              alert || openedBy === 'touch'
                ? true
                : (popup.current?.querySelector<HTMLElement>(START) ?? popup.current)
            }
            className={cx(
              floatClass,
              'relative max-h-[calc(100dvh-2rem)] w-full overflow-y-auto overscroll-contain rounded-xl px-6 not-has-data-actions:pb-6 max-sm:px-5',
              'transition duration-150 data-ending-style:scale-97 data-ending-style:opacity-0',
              'data-starting-style:scale-97 data-starting-style:opacity-0',
              wide ? 'max-w-xl' : 'max-w-md',
            )}
          >
            <div className="sticky top-0 z-2 -mx-1 flex items-start gap-3 bg-float px-1 pt-5 pb-2">
              <Base.Title className="line-clamp-3 min-w-0 grow pt-0.5 font-serif text-title font-bold tracking-tight text-balance">
                {title}
              </Base.Title>
              {!alert && (
                <Base.Close
                  aria-label="Close"
                  className={buttonClass({ look: 'icon', size: 'small' }, '-mr-2')}
                >
                  <X size={18} />
                </Base.Close>
              )}
            </div>
            {description && (
              <Base.Description className="text-small text-pretty text-quiet">
                {description}
              </Base.Description>
            )}
            {children}
          </Base.Popup>
        </Base.Viewport>
      </Base.Portal>
    </Root>
  )
}

/** The buttons at the end of a window. */
export const DialogActions = ({ children }: { children: ReactNode }) => (
  <div data-actions className="sticky bottom-0 z-2 -mx-6 mt-2 max-sm:-mx-5">
    {/* Content that scrolls below the buttons fades out. */}
    <div aria-hidden className="h-4 bg-linear-to-t from-float to-transparent" />
    <div className="flex flex-wrap justify-end gap-2.5 bg-float px-6 pb-6 max-sm:px-5 max-sm:pb-5">
      {children}
    </div>
  </div>
)

/** A quiet box inside a window. */
export const boxClass = 'tray p-4 text-small'
