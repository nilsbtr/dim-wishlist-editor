import { QueryClient } from '@tanstack/react-query'
import { createRouter } from '@tanstack/react-router'

import { routeTree } from './routeTree.gen.ts'
import { Loading } from './ui/loading.tsx'

export function getRouter() {
  // The dataset only changes with a new deployment, so nothing goes stale while a tab is open.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, gcTime: Infinity } },
  })
  return createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    defaultPendingComponent: Loading,
    // It may leave as soon as the page is ready.
    defaultPendingMinMs: 0,
    scrollRestoration: true,
  })
}

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** The roll to open on the page of a weapon. */
    roll?: string
  }
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
