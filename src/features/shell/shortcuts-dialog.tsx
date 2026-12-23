import { formatForDisplay } from '@tanstack/react-hotkeys'

import { Dialog } from '../../ui/dialog.tsx'
import { Kbd } from '../../ui/surfaces.tsx'

type Shortcut = [action: string, ...keys: string[]] | false

const groups = (canEdit: boolean): [title: string, shortcuts: Shortcut[]][] => [
  [
    'Everywhere in a wishlist',
    [
      ['Search', '/', formatForDisplay('Mod+K')],
      canEdit && ['Undo', formatForDisplay('Mod+Z')],
      canEdit && ['Redo', formatForDisplay('Mod+Shift+Z')],
      ['Move through weapons or perks', '←', '↑', '↓', '→'],
      ['Show these shortcuts', '?'],
    ],
  ],
  [
    'On a weapon',
    [
      canEdit && ['Pick a perk', 'Space'],
      canEdit && ['Pick only this perk', 'Shift', 'Space or click'],
      ['Next or previous weapon', 'J', 'K'],
      ['Open a roll', '1–9'],
      canEdit && ['Add a roll', 'N'],
      canEdit && ['Duplicate the open roll', 'D'],
      canEdit && ['Delete the open roll', formatForDisplay('Backspace')],
      canEdit && ['Mark it as good or trash', 'G', 'X'],
      canEdit && ['Write notes', 'E'],
      canEdit && ['Move a roll', 'Space', '↑', '↓'],
      canEdit && ['Move a choice of the open roll', 'Space', '←', '→'],
      ['Test the rolls on a drop', 'T'],
      ['Show stats and texts of enhanced perks', 'H'],
      ['Show stats with a masterwork or catalyst', 'M'],
    ],
  ],
]

const isThere = <T,>(shortcut: T | false): shortcut is T => shortcut !== false

interface ShortcutsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Otherwise keys that change something do nothing. */
  canEdit: boolean
}

export const ShortcutsDialog = ({ canEdit, ...props }: ShortcutsDialogProps) => (
  <Dialog {...props} title="Keyboard shortcuts">
    {groups(canEdit).map(([title, shortcuts]) => (
      <section key={title} className="mt-5">
        <h3 className="text-note font-medium text-quiet">{title}</h3>
        <dl className="mt-1.5 divide-y divide-line/60">
          {shortcuts.filter(isThere).map(([action, ...keys]) => (
            <div key={action} className="flex min-h-9 items-center justify-between gap-4">
              <dt className="text-small">{action}</dt>
              <dd className="flex gap-1">
                {keys.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    ))}
  </Dialog>
)
