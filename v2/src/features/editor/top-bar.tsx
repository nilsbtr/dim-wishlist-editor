import { Link } from '@tanstack/react-router'
import { ChevronLeft, Redo2, Undo2 } from 'lucide-react'
import { useState } from 'react'

import { Button, buttonClass } from '../../ui/button.tsx'
import { ThemeSwitch } from '../../ui/theme-switch.tsx'

interface TopBarProps {
  name: string
  canUndo: boolean
  canRedo: boolean
  saveFailed: boolean
  onRename: (name: string) => void
  onUndo: () => void
  onRedo: () => void
  onExport: () => void
}

export function TopBar(props: TopBarProps) {
  const { name, canUndo, canRedo, saveFailed, onRename, onUndo, onRedo, onExport } = props
  return (
    <header className="flex h-14 items-center gap-1 px-4 max-sm:px-2">
      <Link
        to="/lists"
        className={buttonClass({}, '-ml-2.5 gap-1 text-quiet hover:text-ink max-sm:ml-0')}
      >
        <ChevronLeft size={16} />
        <span className="max-sm:sr-only">Wishlists</span>
      </Link>
      <NameField key={name} name={name} onRename={onRename} />
      {saveFailed && (
        <p role="alert" className="text-small text-trash">
          Your browser could not save the last change. Export a copy to be safe.
        </p>
      )}
      <div className="ml-auto flex items-center gap-1">
        <Button look="icon" aria-label="Undo" disabled={!canUndo} onClick={onUndo}>
          <Undo2 size={18} />
        </Button>
        <Button look="icon" aria-label="Redo" disabled={!canRedo} onClick={onRedo}>
          <Redo2 size={18} />
        </Button>
        <span className="max-sm:hidden">
          <ThemeSwitch />
        </span>
        <Button look="primary" className="ml-2 max-sm:ml-1" onClick={onExport}>
          Export<span className="-ml-1 max-sm:hidden">for DIM</span>
        </Button>
      </div>
    </header>
  )
}

/** The name is a text field that looks like a title until it is used. */
function NameField({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState(name)
  const save = () => {
    const next = draft.trim()
    if (next && next !== name) onRename(next)
    else setDraft(name)
  }
  return (
    <input
      aria-label="Wishlist name"
      value={draft}
      maxLength={120}
      onChange={({ target }) => setDraft(target.value)}
      onBlur={save}
      onKeyDown={({ key, currentTarget }) => {
        if (key === 'Enter') currentTarget.blur()
      }}
      className="field-sizing-content h-9 min-w-20 max-w-md shrink truncate rounded-md px-2 font-semibold hover:bg-ink/6 max-sm:px-1"
    />
  )
}
