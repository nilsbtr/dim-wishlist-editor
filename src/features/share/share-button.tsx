import { CloudAlert, CloudOff, Users } from 'lucide-react'
import { useSyncExternalStore } from 'react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import type { ListSession, Sheets } from '../../storage/session.ts'
import { Button } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { Hint } from '../../ui/hint.tsx'
import { describeConnection, sayWhoIsHere } from './words.ts'

/** Weapons that somebody with a newer version of the app has added. */
export const countUnknown = (armory: Armory, sheets: Sheets) =>
  [...sheets.keys()].filter((weapon) => !armory.weapon(weapon)).length

export const reloadToSee = (unknown: number) =>
  `Reload the page to see ${plural(unknown, 'new weapon')}.`

interface ShareButtonProps {
  armory: Armory
  session: ListSession
  onClick: () => void
}

/** Shows for a shared wishlist how many are here, and whether changes get to them. */
export function ShareButton({ armory, session, onClick }: ShareButtonProps) {
  const { share, connection, sheets, canEdit } = useSyncExternalStore(
    session.subscribe,
    session.getState,
  )
  if (!share) return null
  const unknown = countUnknown(armory, sheets)
  const isOnline = connection?.status === 'online'
  const needsHelp = connection?.status === 'too-large' || connection?.status === 'outdated'
  const Icon = isOnline || !connection ? Users : needsHelp ? CloudAlert : CloudOff
  const count = isOnline ? connection.people.length + 1 : 0
  const text = [
    isOnline ? `${sayWhoIsHere(connection.people)}.` : describeConnection(connection, canEdit),
    unknown > 0 && reloadToSee(unknown),
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <Hint text={text}>
      <Button
        size="small"
        aria-label={`Shared${count > 1 ? `, ${count} people` : ''}. ${text}`}
        onClick={onClick}
        className={cx(
          'relative gap-1.5 px-2 pointer-coarse:min-w-10 pointer-coarse:justify-center',
          !connection && 'opacity-60',
          !isOnline && connection && 'text-warn',
        )}
      >
        <Icon size={17} aria-hidden />
        {count > 1 && <span className="tabular-nums">{count}</span>}
        {(needsHelp || unknown > 0) && (
          <span
            aria-hidden
            className="absolute top-1 right-1 size-2.5 rounded-full border-2 border-well bg-ink"
          />
        )}
      </Button>
    </Hint>
  )
}
