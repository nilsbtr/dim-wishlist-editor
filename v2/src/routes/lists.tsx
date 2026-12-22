import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

export const Route = createFileRoute('/lists')({ ssr: false, component: Lists })

function Lists() {
  const [count, setCount] = useState(0)
  return (
    <main>
      <h1>Your wishlists</h1>
      <button type="button" onClick={() => setCount(count + 1)}>
        Clicked {count}
      </button>
    </main>
  )
}
