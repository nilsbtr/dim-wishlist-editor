import { Toast } from '@base-ui/react/toast'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

import { buttonClass } from './button.tsx'
import { cx } from './classes.ts'
import { popupClass } from './popup.ts'

const toasts = Toast.createToastManager()

/** Says what just happened at the bottom of the screen, maybe with a way back. */
export const notify = (title: string, undo?: () => void) => {
  // Otherwise the older one would come back once this one is gone.
  toasts.close()
  const id = toasts.add({
    title,
    timeout: undo ? 6000 : 3500,
    ...(undo && {
      actionProps: {
        children: 'Undo',
        onClick: () => {
          undo()
          toasts.close(id)
        },
      },
    }),
  })
}

/** Its way back is outdated once something else was undone. */
export const dismissNotes = () => toasts.close()

export const Toaster = ({ children }: { children: ReactNode }) => (
  <Toast.Provider toastManager={toasts} limit={1}>
    {children}
    <Toast.Portal>
      {/* Large screens have it in the corner, where it covers neither perks nor stats. */}
      <Toast.Viewport className="fixed inset-x-0 bottom-6 z-70 mx-auto w-fit max-w-[calc(100vw-1.5rem)] max-lg:bottom-23 lg:right-4 lg:left-auto">
        <Messages />
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
)

const Messages = () =>
  Toast.useToastManager().toasts.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      data-toast=""
      className={cx(
        popupClass,
        'flex items-center gap-1 py-1.5 pr-1.5 pl-4 text-small duration-200 data-limited:hidden',
        'data-ending-style:translate-y-2 data-starting-style:translate-y-3',
      )}
    >
      <Toast.Title className="mr-3 font-medium" />
      <Toast.Action className={buttonClass({ look: 'accent', size: 'small' })} />
      <Toast.Close aria-label="Close" className={buttonClass({ look: 'icon', size: 'small' })}>
        <X size={16} />
      </Toast.Close>
    </Toast.Root>
  ))
