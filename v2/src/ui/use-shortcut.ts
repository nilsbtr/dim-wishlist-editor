import { type RegisterableHotkey, useHotkey, type UseHotkeyOptions } from '@tanstack/react-hotkeys'

/** Windows, drawers, menus and open select boxes, but not the messages at the bottom. */
const LAYERS =
  '[role="dialog"]:not([data-toast]), [role="alertdialog"], [role="menu"], [role="listbox"]'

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
