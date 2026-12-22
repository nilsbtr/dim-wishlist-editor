import { createFileRoute } from '@tanstack/react-router'

import { startSignIn } from '#/server/github.server.ts'

export const Route = createFileRoute('/auth/github/')({
  server: {
    handlers: {
      GET: ({ request }) => startSignIn(new URL(request.url).searchParams.get('returnTo')),
    },
  },
})
