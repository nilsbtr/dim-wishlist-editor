import type { ReactNode } from 'react'

import { releaseName, TAG_LABELS } from '../../domain/labels.ts'
import { cx } from '../../ui/classes.ts'
import { artOf } from '../../ui/game-icon.tsx'
import { Board } from './board.tsx'
import type { RollEditor } from './use-roll-editor.ts'

interface StageProps {
  editor: RollEditor
  wanted: number[]
  /** Actions below the weapon's name. */
  children?: ReactNode
}

/** The weapon in its own light, and below it every perk to choose from. */
export function Stage({ editor, wanted, children }: StageProps) {
  const { weapon, armory } = editor
  const { name, type, element, frame, ammo, champions, release, event, source, tags } = weapon
  const origin = [
    releaseName(release),
    event,
    ...(tags ?? []).map((tag) => TAG_LABELS[tag].toLowerCase()),
    armory.distinction(weapon.hash),
  ]
  return (
    <>
      {/* The picture is always shown at night. On the light theme it ends below the name. */}
      <header className="night relative bg-ground text-ink dark:bg-transparent">
        <div
          aria-hidden
          className="art pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden dark:h-[34rem] max-sm:dark:h-96 dark:[mask-image:linear-gradient(#000_55%,transparent)]"
        >
          <img
            key={weapon.hash}
            src={artOf(weapon.hash)}
            alt=""
            className="absolute -top-16 -right-[4%] w-[clamp(31rem,100%,60rem)] max-w-none animate-arrive max-sm:-top-4 max-sm:-right-2"
          />
        </div>
        <div className="relative [text-shadow:0_0_3px_var(--ground),0_0_16px_var(--ground),0_0_32px_var(--ground)] min-h-[min(29cqw,23rem)] px-8 pt-20 pb-7 max-sm:px-4 max-sm:pt-42 max-sm:pb-5">
          <h1
            className={cx(
              'max-w-[13ch] text-name font-extrabold tracking-tight text-balance font-stretch-expanded',
              name.length > 20 && 'text-[clamp(1.875rem,3.4vw,3.5rem)]',
            )}
          >
            {name}
          </h1>
          <p className="mt-3 font-semibold">
            {/* Keeps its color when a trash roll drains the page. */}
            {element && (
              <span data-element={element} className="text-light">
                {element}{' '}
              </span>
            )}
            {type.toLowerCase()}, {frame}
          </p>
          <p className="max-w-md text-small text-pretty text-quiet">
            {ammo} ammo{champions && `, strong against ${champions.join(' or ')} Champions`}.{' '}
            {origin.filter(Boolean).join(', ')}. {source}
          </p>
          {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
        </div>
      </header>
      <div className="relative px-8 pt-3 pb-14 max-sm:px-4 max-sm:pb-32">
        <Board editor={editor} wanted={wanted} />
      </div>
    </>
  )
}
