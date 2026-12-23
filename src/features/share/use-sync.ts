import { useEffect, useRef, useSyncExternalStore } from 'react'

import type { ListSession } from '../../storage/session.ts'
import { notify } from '../../ui/toaster.tsx'

const useIsShared = (session: ListSession) =>
  useSyncExternalStore(session.subscribe, () => session.getState().share !== undefined)

/** Keeps a shared wishlist up to date for as long as it is on screen. */
export function useSync(session: ListSession) {
  const isShared = useIsShared(session)
  useEffect(() => {
    if (!isShared) return undefined
    let release: (() => void) | undefined
    let isOver = false
    // Loaded on demand, because most wishlists are not shared.
    void import('../../storage/sync.ts').then(({ stayInSync }) => {
      if (!isOver) release = stayInSync(session)
    })
    return () => {
      isOver = true
      release?.()
    }
  }, [session, isShared])
}

/** Lets the others see which weapon is open here. */
export function useIntroduction(session: ListSession, weapon: number | undefined) {
  const isShared = useIsShared(session)
  useEffect(() => {
    if (!isShared) return undefined
    // With several tabs it is the one in front that counts.
    const introduce = () => {
      if (document.visibilityState === 'visible') session.introduce(weapon)
    }
    introduce()
    document.addEventListener('visibilitychange', introduce)
    return () => document.removeEventListener('visibilitychange', introduce)
  }, [session, isShared, weapon])
}

/** Says so when the sharing ends, whoever ended it. */
export function useEndOfSharing(session: ListSession) {
  const isShared = useIsShared(session)
  const wasShared = useRef(isShared)
  useEffect(() => {
    if (wasShared.current && !isShared) notify('Sharing has ended. This is a copy of your own now.')
    wasShared.current = isShared
  }, [isShared])
}
