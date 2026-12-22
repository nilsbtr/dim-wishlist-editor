import { createFileRoute, Link } from '@tanstack/react-router'

export const Route = createFileRoute('/')({ component: Landing })

function Landing() {
  return (
    <main>
      <h1>Tell DIM which rolls to keep.</h1>
      <Link to="/lists">Your wishlists</Link>
    </main>
  )
}
