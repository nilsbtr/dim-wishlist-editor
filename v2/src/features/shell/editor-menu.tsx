import { Menu } from '@base-ui/react/menu'
import { useHotkey } from '@tanstack/react-hotkeys'
import { EllipsisVertical, ExternalLink, Keyboard, Moon, Pencil, Sun } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'

import type { ListSession } from '../../storage/session.ts'
import { buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { menuItemClass, popupClass } from '../../ui/popup.ts'
import { Kbd } from '../../ui/surfaces.tsx'
import { toggleTheme } from '../../ui/theme-switch.tsx'
import { DetailsDialog } from '../lists/details-dialog.tsx'
import { ShortcutsDialog } from './shortcuts-dialog.tsx'

interface EditorMenuProps {
  session: ListSession
  /** Links that have no room in the bar. */
  sites: [name: string, url: string][]
}

/** Everything that is needed less often. */
export function EditorMenu({ session, sites }: EditorMenuProps) {
  const { list } = useSyncExternalStore(session.subscribe, session.getState)
  const [editing, setEditing] = useState(false)
  const [helping, setHelping] = useState(false)
  useHotkey('?', () => setHelping(true), { ignoreInputs: true })

  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          aria-label="More"
          className={buttonClass({ look: 'icon', size: 'small' }, 'data-popup-open:bg-ink/7')}
        >
          <EllipsisVertical size={18} />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner align="end" sideOffset={6} className="z-50">
            <Menu.Popup className={cx(popupClass, 'min-w-56 py-1')}>
              <Menu.Item className={menuItemClass} onClick={() => setEditing(true)}>
                <Pencil size={16} /> Edit details
              </Menu.Item>
              <Menu.Item className={menuItemClass} onClick={() => setHelping(true)}>
                <Keyboard size={16} /> Keyboard shortcuts
                <Kbd className="ml-auto">?</Kbd>
              </Menu.Item>
              <Menu.Item className={menuItemClass} onClick={toggleTheme}>
                <Sun size={16} className="hidden dark:block" />
                <Moon size={16} className="dark:hidden" />
                <span className="hidden dark:inline">Light theme</span>
                <span className="dark:hidden">Dark theme</span>
              </Menu.Item>
              {sites.length > 0 && <Menu.Separator className="my-1 h-px bg-line" />}
              {sites.map(([name, url]) => (
                <Menu.LinkItem
                  key={name}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className={menuItemClass}
                >
                  <ExternalLink size={16} /> {name}
                </Menu.LinkItem>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <DetailsDialog
        open={editing}
        onOpenChange={setEditing}
        details={list}
        onSave={(details) => session.setDetails(details)}
      />
      <ShortcutsDialog open={helping} onOpenChange={setHelping} />
    </>
  )
}
