import { Menu } from '@base-ui/react/menu'
import { EllipsisVertical } from 'lucide-react'
import { type ComponentType, type ReactNode, useState } from 'react'

import { buttonClass } from './button.tsx'
import { cx } from './classes.ts'
import { popupClass } from './popup.ts'

interface ActionMenuProps {
  label: string
  className?: string
  /** Where the keyboard goes on if the menu itself goes away with its action. */
  finalFocus?: () => HTMLElement | null
  children: ReactNode
}

export const menuPopupClass = cx(popupClass, 'max-w-72 min-w-48 py-1')

/** Everything that is needed less often, behind three dots. */
export function ActionMenu({ label, className, finalFocus, children }: ActionMenuProps) {
  /** Without an action the button is still there, and the keyboard goes back to it. */
  const [hasActed, setActed] = useState(false)
  return (
    <Menu.Root onOpenChange={(_, { reason }) => setActed(reason === 'item-press')}>
      <Menu.Trigger
        aria-label={label}
        className={buttonClass(
          { look: 'icon', size: 'small' },
          cx('data-popup-open:bg-ink/7', className),
        )}
      >
        <EllipsisVertical size={18} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} className="z-60">
          <Menu.Popup
            className={menuPopupClass}
            finalFocus={() => (hasActed && finalFocus?.()) || true}
          >
            {children}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

interface ActionProps {
  icon?: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>
  onClick: () => void
  disabled?: boolean
  /** It takes something away. The first of such actions stands apart. */
  danger?: boolean
  isRed?: boolean
  children: ReactNode
}

export const Action = ({
  icon: Icon,
  danger = false,
  isRed = danger,
  children,
  ...props
}: ActionProps) => (
  <>
    {danger && <Menu.Separator className="my-1 h-px bg-line" />}
    <Menu.Item
      className={cx(
        'mx-1 flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-small outline-none select-none data-disabled:opacity-40 data-highlighted:bg-ink/8 pointer-coarse:min-h-11',
        isRed && 'text-trash',
      )}
      {...props}
    >
      {Icon && <Icon size={16} aria-hidden />} {children}
    </Menu.Item>
  </>
)
