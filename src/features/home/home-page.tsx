import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  ExternalLink,
  type LucideIcon,
  MousePointerClick,
  Upload,
  Zap,
} from 'lucide-react'
import type { ReactNode } from 'react'

import { useOverview } from '../../storage/overview.ts'
import { SYNC_URL } from '../../storage/sync-server.ts'
import { AmmoBadge, Badge, ElementBadge, VerdictSeal } from '../../ui/badge.tsx'
import { buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { litAt, PerkIcon, WeaponIcon } from '../../ui/game-icon.tsx'
import { Logo } from '../../ui/logo.tsx'
import { textLinkClass } from '../../ui/popup.ts'
import { Steady } from '../../ui/steady.tsx'
import { Backdrop } from '../../ui/surfaces.tsx'
import { armoryQuery } from '../armory/armory-query.ts'
import { PageButtons } from '../shell/page-buttons.tsx'
import { Example } from './example.tsx'
import { EXAMPLE as WEAPON, EXAMPLE_COLUMNS } from './example-data.ts'

/** Three perks of one column, the first two of them picked. */
const PERKS = EXAMPLE_COLUMNS[1]!.options.slice(0, 3)

const CREATE = 'Create your first wishlist'

const SITES = [
  ['Destiny Item Manager', 'https://destinyitemmanager.com'],
  ['light.gg', 'https://www.light.gg'],
  ['destiny.report', 'https://destiny.report'],
] as const

export function HomePage() {
  // Gets the weapon data ready for the next page.
  useQuery(armoryQuery)
  const lists = useOverview()
  const last = lists?.[0]
  const isNew = lists?.length === 0

  return (
    <main className="relative isolate">
      <Backdrop />
      <PageButtons className="absolute top-4 right-4 z-10 sm:right-5" />
      <div className="mx-auto max-w-6xl px-6 pt-20 pb-16 max-sm:px-4 max-sm:pt-18">
        <div className="grid items-center gap-x-14 gap-y-12 max-lg:grid-cols-[minmax(0,1fr)] lg:grid-cols-[1fr_1.2fr]">
          <div className="animate-rise max-lg:text-center">
            <Logo
              isDrawn
              className="emblem mb-7 size-20 max-lg:mx-auto max-sm:mb-5 max-sm:size-16"
            />
            <h1 className="font-serif text-hero font-bold tracking-tight">
              {/* Until its font is there, the name is wider. */}
              <span className="whitespace-nowrap">DIM Wishlist</span>{' '}
              <span className="text-accent-line">Editor</span>
            </h1>
            <p className="mt-5 max-w-md text-lead text-pretty text-quiet max-lg:mx-auto">
              Pick the perks you are after. Destiny Item Manager then marks every drop that has
              them, so you never miss a god roll again.
            </p>
            <div className="mt-8 flex flex-wrap gap-3 max-lg:justify-center max-[24.25rem]:flex-col max-[24.25rem]:items-center">
              <Link
                to="/lists"
                {...(isNew && { hash: 'new' })}
                className={buttonClass({ look: 'primary' }, 'group h-11 px-5 max-sm:px-4')}
              >
                {/* The wishlists are read after the page is there. */}
                <Steady largest={CREATE} className="text-center">
                  {isNew ? CREATE : 'View wishlists'}
                </Steady>
                <ArrowRight
                  size={17}
                  aria-hidden
                  className="transition-transform group-hover:translate-x-0.5"
                />
              </Link>
              <a href="#how" className={buttonClass({ look: 'outline' }, 'h-11 px-5 max-sm:px-4')}>
                How it works
              </a>
            </div>
            <p className="mt-5 min-h-6 text-small text-quiet">
              {last && (
                <span className="animate-rise">
                  Last edited:{' '}
                  <Link
                    to="/lists/$listId"
                    params={{ listId: last.id }}
                    search={last.weapons > 0 ? { mine: true } : {}}
                    className={textLinkClass}
                  >
                    {last.name}
                  </Link>
                </span>
              )}
              {isNew && (
                <span className="animate-rise">
                  Already have one for DIM?{' '}
                  <Link to="/lists" hash="import" className={textLinkClass}>
                    Import it
                  </Link>
                </span>
              )}
            </p>
          </div>
          <Example className="animate-rise [animation-delay:90ms]" />
        </div>

        <section aria-labelledby="how" className="mt-20 max-sm:mt-14">
          <h2 id="how" className="scroll-mt-8 font-serif text-title font-bold tracking-tight">
            How it works
          </h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            <Step
              number={1}
              title="Pick a weapon"
              text="Search by name, by type, or by the perks you want on it."
            >
              <div className="flex items-center gap-3.5 rounded-lg border bg-card p-3 shadow-soft">
                <WeaponIcon {...WEAPON} className="size-13" />
                <div className="min-w-0">
                  <p className="text-small font-semibold">Fatebringer</p>
                  <div className="mt-1.5 flex gap-1.5">
                    <ElementBadge element="Kinetic" />
                    <AmmoBadge ammo="Primary" />
                  </div>
                </div>
              </div>
            </Step>
            <Step
              number={2}
              title="Choose its perks"
              text="Several in one column mean that any of them is fine."
            >
              <div className="w-full max-w-60 rounded-lg border bg-card p-1.5 shadow-soft">
                {PERKS.map(({ name, plug }, index) => (
                  <div
                    key={name}
                    data-lit={litAt(index < 2 ? index : -1)}
                    className={cx(
                      'perk-row flex h-11 items-center gap-2.5 rounded-md px-1.5 text-small font-medium',
                      index > 1 && 'text-quiet',
                    )}
                  >
                    <PerkIcon plug={plug} lit={litAt(index < 2 ? index : -1)} size="small" />
                    {name}
                  </div>
                ))}
              </div>
            </Step>
            <Step
              number={3}
              title="Load the list in DIM"
              text="Every drop that matches gets a thumbs-up, trash gets a thumbs-down."
            >
              <div className="flex items-end gap-4">
                <span className="relative">
                  <WeaponIcon {...WEAPON} className="size-19 rounded-lg" />
                  <VerdictSeal verdict="good" />
                </span>
                <Badge tone="PvE" className="mb-1 ml-1">
                  PvE
                </Badge>
              </div>
            </Step>
          </ol>
        </section>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <InfoCard icon={Zap} title="More than one roll">
            Put your rolls in order. DIM shows the first one that matches, so the best goes on top.
          </InfoCard>
          <InfoCard icon={Upload} title="Bring your own list">
            Import any list made for DIM, or a backup from this editor, and go on from there.
          </InfoCard>
          <InfoCard icon={MousePointerClick} title="No account needed">
            {`Everything is saved in this browser. Download a backup to keep a copy, or ${SYNC_URL ? 'share a list and work on it with your friends' : 'export a list to share it'}.`}
          </InfoCard>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-2.5 border-t border-line/60 pt-6">
          <p className="mr-2 text-small text-quiet">Useful with it</p>
          {SITES.map(([name, url]) => (
            <a
              key={name}
              href={url}
              target="_blank"
              rel="noreferrer"
              className={buttonClass({ look: 'outline', size: 'small' })}
            >
              {name}
              <ExternalLink size={13} aria-hidden className="text-quiet" />
            </a>
          ))}
        </div>
      </div>
    </main>
  )
}

interface StepProps {
  number: number
  title: string
  text: string
  /** A small picture of the step. */
  children: ReactNode
}

const Step = ({ number, title, text, children }: StepProps) => (
  <li className="sheen flex flex-col overflow-hidden">
    <div aria-hidden className="grid h-44 place-items-center border-b border-line/60 bg-well px-5">
      {children}
    </div>
    <div className="p-5">
      <h3 className="font-semibold">
        <span className="mr-2 text-accent-ink">{number}</span>
        {title}
      </h3>
      <p className="mt-1 text-small text-pretty text-quiet">{text}</p>
    </div>
  </li>
)

interface InfoCardProps {
  icon: LucideIcon
  title: string
  children: string
}

const InfoCard = ({ icon: Icon, title, children }: InfoCardProps) => (
  <section className="sheen p-5">
    <h3 className="flex items-center gap-3 font-semibold">
      <span className="grid size-9 place-items-center rounded-lg bg-accent/12 text-accent-ink">
        <Icon size={18} aria-hidden />
      </span>
      {title}
    </h3>
    <p className="mt-3 text-small text-pretty text-quiet">{children}</p>
  </section>
)
