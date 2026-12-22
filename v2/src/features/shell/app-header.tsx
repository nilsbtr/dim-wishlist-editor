import { Link } from '@tanstack/react-router'
import { House, List } from 'lucide-react'

import { buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { ThemeSwitch } from '../../ui/theme-switch.tsx'

const PAGES = [
  { to: '/', label: 'Home', icon: House, exact: true },
  { to: '/lists', label: 'Wishlists', icon: List, exact: false },
] as const

const PROFILES = [
  {
    href: 'https://github.com/nilsbtr/dim-wishlist-editor',
    label: 'GitHub',
    path: 'M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.55v-2.15c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.55A11.5 11.5 0 0 0 12 .5Z',
  },
  {
    href: 'https://x.com/ShaxxsNightclub',
    label: 'X',
    path: 'M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.22-6.82-5.96 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z',
  },
]

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-ground/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-480 items-center gap-6 px-6 max-sm:gap-3 max-sm:px-4">
        <Link to="/" className="group flex items-center gap-2.5 rounded-md">
          <span
            aria-hidden
            className="size-8 bg-ink transition-transform group-hover:rotate-12 [mask:url(/logo.svg)_center/contain_no-repeat]"
          />
          <span className="text-small font-semibold tracking-tight max-md:sr-only">
            DIM Wishlist Editor
          </span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1">
          {PAGES.map(({ to, label, icon: Icon, exact }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact }}
              activeProps={{ className: 'bg-accent/12 text-accent-ink hover:bg-accent/18' }}
              inactiveProps={{ className: 'text-quiet hover:bg-ink/7 hover:text-ink' }}
              className="flex h-9 items-center gap-2 rounded-md px-3 text-small font-medium transition-colors"
            >
              <Icon size={16} aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-0.5">
          {PROFILES.map(({ href, label, path }) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noreferrer"
              aria-label={label}
              title={label}
              className={cx(buttonClass({ look: 'icon', size: 'small' }), 'max-sm:hidden')}
            >
              <svg viewBox="0 0 24 24" aria-hidden className="size-4 fill-current">
                <path d={path} />
              </svg>
            </a>
          ))}
          <ThemeSwitch />
        </div>
      </div>
    </header>
  )
}
