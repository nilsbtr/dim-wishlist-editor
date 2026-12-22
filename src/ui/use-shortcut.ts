import { type RegisterableHotkey, useHotkey, type UseHotkeyOptions } from '@tanstack/react-hotkeys'

/**
 * Windows, drawers, menus and open select boxes, but neither messages nor explanations. One that is
 * closed and only fades out does not count, or quick fingers would type into nothing.
 */
const LAYERS =
  ':is([role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]):not([data-toast], [data-info], [data-closed], [data-closed] *)'

/**
 * A key that works on the page itself. It rests while anything lies above the page, so nothing
 * changes unseen behind an open window.
 */
export const useShortcut = (
  key: RegisterableHotkey,
  action: () => void,
  options: UseHotkeyOptions = { ignoreInputs: true },
) =>
  useHotkey(
    key,
    () => {
      if (!document.querySelector(LAYERS)) action()
    },
    options,
  )
