import { useHotkey } from '@tanstack/react-hotkeys'

import type { RollEditor } from './use-roll-editor.ts'

/** Number keys switch rolls, N starts a new one, D duplicates and Backspace deletes. */
export function useRollKeys({ rolls, active, select, startNew, duplicate, remove }: RollEditor) {
  const open = (digit: string) => {
    const roll = rolls[Number(digit) - 1]
    if (roll) select(roll.id)
  }
  const options = { ignoreInputs: true }
  useHotkey('1', () => open('1'), options)
  useHotkey('2', () => open('2'), options)
  useHotkey('3', () => open('3'), options)
  useHotkey('4', () => open('4'), options)
  useHotkey('5', () => open('5'), options)
  useHotkey('6', () => open('6'), options)
  useHotkey('7', () => open('7'), options)
  useHotkey('8', () => open('8'), options)
  useHotkey('9', () => open('9'), options)
  useHotkey('N', startNew, options)
  useHotkey('D', () => active && duplicate(active), options)
  useHotkey('Backspace', () => active && remove(active), options)
}
