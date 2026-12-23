import { lazy, Suspense, useState } from 'react'

import type { Armory } from '../../domain/armory.ts'
import type { ListSession } from '../../storage/session.ts'

export interface ShareWindowProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  armory: Armory
  session: ListSession
}

const ShareDialog = lazy(() => import('./share-dialog.tsx'))

/** The window for everything about sharing. Its code is only loaded when somebody opens it. */
export function ShareWindow(props: ShareWindowProps) {
  const [isNeeded, setNeeded] = useState(props.open)
  if (props.open && !isNeeded) setNeeded(true)
  return (
    isNeeded && (
      <Suspense fallback={null}>
        <ShareDialog {...props} />
      </Suspense>
    )
  )
}
