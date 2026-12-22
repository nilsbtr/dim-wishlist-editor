import { Link } from '@tanstack/react-router'
import { ChevronLeft, Redo2, Search, Undo2 } from 'lucide-react'
import { useState } from 'react'

import type { Element } from '../../domain/dataset.ts'
import { Button, buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { ThemeSwitch } from '../../ui/theme-switch.tsx'

interface TopBarProps {
  name: string
  canUndo: boolean
  canRedo: boolean
  saveFailed: boolean
  /** The bar lies on top of the weapon's picture. */
  overlay: boolean
  /** Keeps the button in the weapon's color, also while a trash roll is open. */
  element: Element
  scrolled: boolean
  onFind?: () => void
  onRename: (name: string) => void
  onUndo: () => void
  onRedo: () => void
  onExport: () => void
}

export function TopBar(props: TopBarProps) {
  const { name, canUndo, canRedo, saveFailed, overlay, scrolled, onFind } = props
  return (
    <header
      className={cx(
        'flex h-14 items-center text-ink transition-colors',
        overlay && 'night absolute inset-x-0 top-0 z-10',
        overlay && scrolled && 'bg-deep',
      )}
    >
      {/* The three parts line up with the columns below. */}
      <div
        className={cx('flex justify-center px-2', overlay && 'lg:w-20 2xl:w-60 2xl:justify-start')}
      >
        <Link to="/lists" className={buttonClass({}, 'gap-1 px-2')}>
          <ChevronLeft size={20} />
          <span className={cx(overlay ? 'max-2xl:sr-only' : 'max-md:sr-only')}>Wishlists</span>
        </Link>
      </div>
      <NameField key={name} name={name} onRename={props.onRename} />
      {saveFailed && (
        <p role="alert" className="text-small text-trash">
          Your browser could not save the last change. Export a copy to be safe.
        </p>
      )}
      {onFind && (
        <button
          type="button"
          onClick={onFind}
          className="mr-4 ml-auto flex h-10 items-center gap-2.5 rounded-md bg-ink/10 px-3 text-small text-quiet transition-colors hover:bg-ink/16 hover:text-ink max-sm:mr-0 max-sm:bg-transparent lg:w-60"
        >
          <Search size={17} />
          <span className="max-md:sr-only">Search weapons or perks</span>
          <kbd className="ml-auto font-sans max-lg:hidden">/</kbd>
        </button>
      )}
      <div
        className={cx(
          'flex items-center justify-end gap-1 pr-4 max-sm:pr-2',
          onFind ? 'lg:w-96 2xl:w-104' : 'ml-auto',
        )}
      >
        <Button look="icon" aria-label="Undo" disabled={!canUndo} onClick={props.onUndo}>
          <Undo2 size={18} />
        </Button>
        <Button
          look="icon"
          aria-label="Redo"
          disabled={!canRedo}
          onClick={props.onRedo}
          // Small screens only show it when it is of use.
          className={cx(!canRedo && 'max-sm:hidden')}
        >
          <Redo2 size={18} />
        </Button>
        <span className="max-sm:hidden">
          <ThemeSwitch />
        </span>
        <Button
          data-element={props.element}
          look="primary"
          className="ml-2 max-sm:ml-1 max-sm:px-3"
          onClick={props.onExport}
        >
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
      className="field-sizing-content h-9 min-w-20 max-w-md shrink truncate rounded-md px-2 font-bold font-stretch-105% hover:bg-ink/8 max-sm:px-1 lg:ml-6"
    />
  )
}
