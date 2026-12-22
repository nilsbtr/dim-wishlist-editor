import { createFileRoute } from '@tanstack/react-router'

import { finishSignIn } from '#/server/github.server.ts'

export const Route = createFileRoute('/auth/github/callback')({
  server: {
    handlers: { GET: ({ request }) => finishSignIn(new URL(request.url).searchParams) },
  },
})
