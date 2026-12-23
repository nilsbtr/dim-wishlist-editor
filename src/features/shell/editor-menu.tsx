import { useNavigate } from '@tanstack/react-router'
import { CopyPlus, Keyboard, Pencil, Users } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'

import { duplicateList, type ListSession } from '../../storage/session.ts'
import { SYNC_URL } from '../../storage/sync-server.ts'
import { Action, ActionMenu } from '../../ui/action-menu.tsx'
import { Kbd } from '../../ui/surfaces.tsx'
import { ThemeIcon, toggleTheme } from '../../ui/theme-switch.tsx'
import { notify } from '../../ui/toaster.tsx'
import { DetailsDialog } from '../lists/details-dialog.tsx'
import { ShortcutsDialog } from './shortcuts-dialog.tsx'
import { useShortcut } from '../../ui/use-shortcut.ts'

interface EditorMenuProps {
  session: ListSession
  onShare: () => void
}

/** Everything that is needed less often. */
export function EditorMenu({ session, onShare }: EditorMenuProps) {
  const { list, canEdit } = useSyncExternalStore(session.subscribe, session.getState)
  const [editing, setEditing] = useState(false)
  const [helping, setHelping] = useState(false)
  useShortcut('?', () => setHelping(true))
  const navigate = useNavigate()
  const duplicate = async () => {
    const copy = await duplicateList(list.id)
    if (!copy) return
    await navigate({ to: '/lists/$listId', params: { listId: copy.id }, search: { mine: true } })
    notify('This is the copy. The other list stays as it was.')
  }

  return (
    <>
      <ActionMenu label="More">
        {canEdit && (
          <Action icon={Pencil} onClick={() => setEditing(true)}>
            Edit details
          </Action>
        )}
        {SYNC_URL && (
          <Action icon={Users} onClick={onShare}>
            Share
          </Action>
        )}
        <Action
          icon={CopyPlus}
          onClick={() =>
            void duplicate().catch(() => notify('Your browser could not save the copy.'))
          }
        >
          Duplicate wishlist
        </Action>
        <Action icon={Keyboard} onClick={() => setHelping(true)}>
          Keyboard shortcuts
          <Kbd className="ml-auto">?</Kbd>
        </Action>
        <Action icon={ThemeIcon} onClick={toggleTheme}>
          <span className="hidden dark:inline">Light theme</span>
          <span className="dark:hidden">Dark theme</span>
        </Action>
      </ActionMenu>
      <DetailsDialog
        open={editing}
        onOpenChange={setEditing}
        details={list}
        onSave={(details) => session.setDetails(details)}
      />
      <ShortcutsDialog open={helping} onOpenChange={setHelping} canEdit={canEdit} />
    </>
  )
}
