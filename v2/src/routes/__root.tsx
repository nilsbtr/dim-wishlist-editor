import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  ScriptOnce,
  Scripts,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { themeScript } from '#/ui/theme-switch.tsx'
import css from '#/ui/theme.css?url'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'DIM Wishlist Editor' },
    ],
    links: [{ rel: 'stylesheet', href: css }],
  }),
  shellComponent: Shell,
  component: Root,
  notFoundComponent: () => <p>This page does not exist.</p>,
})

function Shell({ children }: { children: ReactNode }) {
  return (
    // The theme script sets an attribute here before React starts.
    <html lang="en" suppressHydrationWarning>
      <head>
        <ScriptOnce>{themeScript}</ScriptOnce>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function Root() {
  const { queryClient } = Route.useRouteContext()
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  )
}
