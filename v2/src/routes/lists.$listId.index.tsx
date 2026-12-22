import { createFileRoute, getRouteApi } from '@tanstack/react-router'

import { BrowserPage } from '#/features/browser/browser-page.tsx'

const list = getRouteApi('/lists/$listId')

export const Route = createFileRoute('/lists/$listId/')({ component: Browser })

function Browser() {
  const { listId } = list.useParams()
  return <BrowserPage key={listId} {...list.useLoaderData()} params={list.useSearch()} />
}
