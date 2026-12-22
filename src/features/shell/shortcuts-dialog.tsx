import { formatForDisplay } from '@tanstack/react-hotkeys'

import { Dialog } from '../../ui/dialog.tsx'
import { Kbd } from '../../ui/surfaces.tsx'

type Shortcut = [action: string, ...keys: string[]]

const groups = (): [title: string, shortcuts: Shortcut[]][] => [
  [
    'Everywhere in a wishlist',
    [
      ['Search', '/', formatForDisplay('Mod+K')],
      ['Undo', formatForDisplay('Mod+Z')],
      ['Redo', formatForDisplay('Mod+Shift+Z')],
      ['Move through weapons or perks', '←', '↑', '↓', '→'],
      ['Show these shortcuts', '?'],
    ],
  ],
  [
    'On a weapon',
    [
      ['Pick a perk', 'Space'],
      ['Pick only this perk', 'Shift', 'Space or click'],
      ['Next or previous weapon', 'J', 'K'],
      ['Open a roll', '1–9'],
      ['Add a roll', 'N'],
      ['Duplicate the open roll', 'D'],
      ['Delete the open roll', formatForDisplay('Backspace')],
      ['Mark it as good or trash', 'G', 'X'],
      ['Write notes', 'E'],
      ['Move a roll', 'Space', '↑', '↓'],
      ['Move a choice of the open roll', 'Space', '←', '→'],
      ['Test the rolls on a drop', 'T'],
      ['Show stats and texts of enhanced perks', 'H'],
      ['Show stats with a masterwork or catalyst', 'M'],
    ],
  ],
]

interface ShortcutsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export const ShortcutsDialog = (props: ShortcutsDialogProps) => (
  <Dialog {...props} title="Keyboard shortcuts">
    {groups().map(([title, shortcuts]) => (
      <section key={title} className="mt-5">
        <h3 className="text-note font-medium text-quiet">{title}</h3>
        <dl className="mt-1.5 divide-y divide-line/60">
          {shortcuts.map(([action, ...keys]) => (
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
