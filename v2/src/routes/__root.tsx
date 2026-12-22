import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  HeadContent,
  Link,
  Outlet,
  ScriptOnce,
  Scripts,
} from '@tanstack/react-router'
import { Compass } from 'lucide-react'
import type { ReactNode } from 'react'

import { AppHeader } from '#/features/shell/app-header.tsx'
import { buttonClass } from '#/ui/button.tsx'
import { EmptyState } from '#/ui/surfaces.tsx'
import { themeScript } from '#/ui/theme-switch.tsx'
import css from '#/ui/theme.css?url'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'DIM Wishlist Editor' },
      {
        name: 'description',
        content:
          'Create and edit weapon wishlists for Destiny Item Manager, right in your browser.',
      },
    ],
    links: [
      { rel: 'stylesheet', href: css },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
    ],
  }),
  shellComponent: Shell,
  component: Root,
  notFoundComponent: () => (
    <main className="mx-auto max-w-xl px-6 py-16">
      <EmptyState
        icon={Compass}
        title="This page does not exist"
        className="sheen"
        actions={
          <Link to="/" className={buttonClass({ look: 'primary' })}>
            Go home
          </Link>
        }
      />
    </main>
  ),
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
      <AppHeader />
      <Outlet />
    </QueryClientProvider>
  )
}
