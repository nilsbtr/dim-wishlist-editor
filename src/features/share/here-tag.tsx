import { Users } from 'lucide-react'
import { useSyncExternalStore } from 'react'

import type { ListSession } from '../../storage/session.ts'
import { sayWhoIsHere } from './words.ts'

/** Says who else has this weapon open. Lies on the edge, so nothing moves when somebody comes. */
export function HereTag({ session, weapon }: { session: ListSession; weapon: number }) {
  const { connection } = useSyncExternalStore(session.subscribe, session.getState)
  const others = connection?.people.filter((person) => person.weapon === weapon) ?? []
  return (
    <p role="status" className="absolute -top-2.5 right-3 z-3 max-w-[70%]">
      {others.length > 0 && (
        <span className="flex h-5 animate-tag items-center gap-1.5 rounded-full border border-ink/45 bg-card px-2 text-[0.6875rem] leading-none font-semibold">
          <Users size={11} strokeWidth={2.5} aria-hidden className="shrink-0" />
          <span className="truncate">{sayWhoIsHere(others)}</span>
        </span>
      )}
    </p>
  )
}
