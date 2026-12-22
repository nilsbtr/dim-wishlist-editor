import sans from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import serif from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2?url'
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

import { buttonClass } from '#/ui/button.tsx'
import { MissingPage } from '#/ui/surfaces.tsx'
import { themeScript } from '#/ui/theme-switch.tsx'
import css from '#/ui/theme.css?url'

const TITLE = 'DIM Wishlist Editor'
const DESCRIPTION =
  'Create and edit weapon wishlists for Destiny Item Manager, right in your browser.'
const SITE = 'https://wishlist.punchedyou.de'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: TITLE },
      { name: 'description', content: DESCRIPTION },
      // The preview that chats and social networks show for a link.
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: TITLE },
      { property: 'og:title', content: TITLE },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:image', content: `${SITE}/share.png` },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: 'The logo and name of the DIM Wishlist Editor' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
      { rel: 'stylesheet', href: css },
      // Early fonts, so that lines do not break differently a moment after the page shows.
      ...[sans, serif].map((href) => ({
        rel: 'preload',
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous' as const,
        href,
      })),
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      { rel: 'manifest', href: '/site.webmanifest' },
    ],
  }),
  shellComponent: Shell,
  component: Root,
  notFoundComponent: () => (
    <MissingPage
      icon={Compass}
      title="This page does not exist"
      actions={
        <Link to="/" className={buttonClass({ look: 'primary' })}>
          Go home
        </Link>
      }
    >
      Not even a blue dropped here. The link may be old or mistyped.
    </MissingPage>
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
      <Outlet />
    </QueryClientProvider>
  )
}
