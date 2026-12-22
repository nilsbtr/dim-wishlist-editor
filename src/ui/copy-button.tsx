import { Copy } from 'lucide-react'

import { DoneButton } from './done-button.tsx'

/** Copies a text and says so for a moment. */
export const CopyButton = ({ text, disabled }: { text: () => string; disabled?: boolean }) => (
  <DoneButton
    icon={Copy}
    label="Copy"
    done="Copied"
    look="outline"
    disabled={disabled}
    onClick={() => navigator.clipboard.writeText(text())}
  />
)
