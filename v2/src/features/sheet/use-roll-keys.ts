import { useShortcut } from '../../ui/use-shortcut.ts'
import { closePerkDetails } from './perk-details.tsx'
import type { RollEditor } from './use-roll-editor.ts'

/** The keys for the open roll, see `shortcuts-dialog.tsx`. */
export function useRollKeys(editor: RollEditor) {
  const { rolls, active, select, startNew, duplicate, remove, update, test } = editor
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
  useShortcut('N', startNew)
  useShortcut('D', () => active && duplicate(active))
  useShortcut('Backspace', () => active && remove(active))
  useShortcut('G', () => active && update(active.id, { verdict: 'good' }))
  useShortcut('X', () => active && update(active.id, { verdict: 'trash' }))
  useShortcut('E', () =>
    // Small screens have the notes in a drawer.
    document.querySelector<HTMLElement>('[data-open-roll] textarea')?.focus(),
  )
  useShortcut('T', () => {
    if (rolls.length === 0) return
    closePerkDetails()
    test.start()
  })
  useShortcut('Escape', test.close, { ignoreInputs: true, enabled: test.run !== undefined })
}
