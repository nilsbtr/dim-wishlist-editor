import { useHotkey } from '@tanstack/react-hotkeys'

import type { Roll } from '../../storage/db.ts'

interface RollKeys {
  rolls: Roll[]
  active: Roll | undefined
  onSelect: (id: string) => void
  onAdd: () => void
  onDuplicate: (roll: Roll) => void
  onDelete: (roll: Roll) => void
}

/** Number keys switch rolls, N starts a new one, D duplicates and Backspace deletes. */
export function useRollKeys({ rolls, active, onSelect, onAdd, onDuplicate, onDelete }: RollKeys) {
  const select = (index: number) => {
    const roll = rolls[index]
    if (roll) onSelect(roll.id)
  }
  const options = { ignoreInputs: true }
  useHotkey('1', () => select(0), options)
  useHotkey('2', () => select(1), options)
  useHotkey('3', () => select(2), options)
  useHotkey('4', () => select(3), options)
  useHotkey('5', () => select(4), options)
  useHotkey('6', () => select(5), options)
  useHotkey('7', () => select(6), options)
  useHotkey('8', () => select(7), options)
  useHotkey('9', () => select(8), options)
  useHotkey('N', onAdd, options)
  useHotkey('D', () => active && onDuplicate(active), options)
  useHotkey('Backspace', () => active && onDelete(active), options)
}
