import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

import { Button } from './button.tsx'

/** Copies a text and says so for a moment. */
export function CopyButton({ text, disabled }: { text: () => string; disabled?: boolean }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(text())
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <Button look="outline" disabled={disabled} onClick={() => void copy()}>
      {copied ? <Check size={16} /> : <Copy size={16} />}
      {copied ? 'Copied' : 'Copy'}
    </Button>
  )
}
