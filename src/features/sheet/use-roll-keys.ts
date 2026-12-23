import { isPhone, isSmallScreen } from '../../ui/screen.ts'
import { useShortcut } from '../../ui/use-shortcut.ts'
import { closePerkDetails } from './perk-details.tsx'
import { notesField } from './roll-panel.tsx'
import type { RollEditor } from './use-roll-editor.ts'

/** The keys for the open roll, see `shortcuts-dialog.tsx`. */
export function useRollKeys(editor: RollEditor) {
  const { rolls, active, select, startNew, duplicate, remove, update, test, setDrawer } = editor
  const { canEnhance, toggleEnhanced, canEdit } = editor
  const editing = { ignoreInputs: true, enabled: canEdit }
  const open = (digit: string) => {
    const roll = rolls[Number(digit) - 1]
    if (roll) select(roll.id)
  }
  useShortcut('1', () => open('1'))
  useShortcut('2', () => open('2'))
  useShortcut('3', () => open('3'))
  useShortcut('4', () => open('4'))
  useShortcut('5', () => open('5'))
  useShortcut('6', () => open('6'))
  useShortcut('7', () => open('7'))
  useShortcut('8', () => open('8'))
  useShortcut('9', () => open('9'))
  useShortcut('N', startNew, editing)
  useShortcut('D', () => active && duplicate(active), editing)
  useShortcut('Backspace', () => active && remove(active), editing)
  useShortcut('G', () => active && update(active.id, { verdict: 'good' }), editing)
  useShortcut('X', () => active && update(active.id, { verdict: 'trash' }), editing)
  const write = () => {
    if (!active) return
    closePerkDetails()
    if (isSmallScreen()) setDrawer({ open: true, tab: 'rolls', writing: true })
    else notesField()?.focus()
  }
  useShortcut('E', write, editing)
  useShortcut('H', toggleEnhanced, { ignoreInputs: true, enabled: canEnhance })
  useShortcut('T', () => {
    if (rolls.length === 0) return
    closePerkDetails()
    test.start()
    // The copy drops inside of it.
    if (isPhone()) setDrawer({ open: true, tab: 'stats' })
  })
  useShortcut('Escape', test.close, { ignoreInputs: true, enabled: test.run !== undefined })
}
