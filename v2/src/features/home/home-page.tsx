import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  ExternalLink,
  FileText,
  LayoutGrid,
  type LucideIcon,
  MousePointerClick,
  Sparkles,
  Target,
  ThumbsUp,
  Upload,
  Zap,
} from 'lucide-react'
import type { ReactNode } from 'react'

import { useOverview } from '../../storage/overview.ts'
import { AmmoBadge, Badge, ElementBadge } from '../../ui/badge.tsx'
import { buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { PerkIcon, WeaponIcon } from '../../ui/game-icon.tsx'
import { Backdrop, StatCard } from '../../ui/surfaces.tsx'
import { armoryQuery } from '../armory/armory-query.ts'
import { PageButtons } from '../shell/page-buttons.tsx'

const ICONS = '/common/destiny2_content/icons'

/** Real examples, written down here so that this page does not wait for the weapon data. */
const WEAPON = {
  icon: `${ICONS}/7741689cbc1102aa9fc742b33a106f19.jpg`,
  watermark: '/common/destiny2_content/icons/0ac354c1c326441716ddb15d2c158c59.png',
  rarity: 'Legendary',
} as const
const PERKS = [
  { name: 'Explosive Payload', icon: `${ICONS}/31f02e5f3bae68ecdfdd3f899cf931c7.png`, lit: true },
  { name: 'Firefly', icon: `${ICONS}/629e225e6f8214326bc1eb0a911a6f6d.png`, lit: true },
  { name: 'Osmosis', icon: `${ICONS}/22ca6e872824561b12e91517e1bde608.png`, lit: false },
]

const SITES = [
  ['Destiny Item Manager', 'https://destinyitemmanager.com', 'amber'],
  ['light.gg', 'https://www.light.gg', 'cyan'],
  ['destiny.report', 'https://destiny.report', 'rose'],
] as const

export function HomePage() {
  // Also gets the weapon data ready for the next page.
  const { data } = useQuery(armoryQuery)
  const lists = useOverview()
  const sum = (key: 'rolls') => lists?.reduce((total, list) => total + list[key], 0)

  return (
    <main className="relative isolate">
      <Backdrop />
      <PageButtons className="absolute top-4 right-4 z-10 sm:right-5" />
      <div className="mx-auto max-w-5xl px-6 pt-18 pb-16 max-sm:px-4">
        <div className="animate-rise text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-accent-ink/25 bg-accent/10 px-4 py-1.5 text-small font-medium text-accent-ink">
            <Sparkles size={16} aria-hidden />
            Destiny 2 weapon rolls
          </p>
          <h1 className="mt-6 font-serif text-hero font-bold tracking-tight">
            <span className="bg-linear-90 from-ink via-ink/90 to-ink/65 bg-clip-text text-transparent">
              DIM Wishlist
            </span>{' '}
            <br />
            <span className="text-accent-ink">Editor</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lead text-balance text-quiet">
            Decide which rolls you are after, and Destiny Item Manager marks every drop that has
            them. Never miss a god roll again.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/lists" className={buttonClass({ look: 'primary' }, 'group h-11 px-5')}>
              View wishlists
              <ArrowRight
                size={17}
                aria-hidden
                className="transition-transform group-hover:translate-x-0.5"
              />
            </Link>
            <a href="#how" className={buttonClass({ look: 'outline' }, 'h-11 px-5')}>
              How it works
            </a>
          </div>
        </div>

        <div className="mt-14 grid animate-rise grid-cols-3 gap-4 [animation-delay:80ms] max-sm:mt-10 max-sm:gap-2.5">
          <StatCard
            icon={Target}
            tone="blue"
            label="Weapons"
            value={data?.armory.catalog.weapons.length}
          />
          <StatCard icon={LayoutGrid} tone="amber" label="Your wishlists" value={lists?.length} />
          <StatCard icon={FileText} tone="emerald" label="Your rolls" value={sum('rolls')} />
        </div>

        <section aria-labelledby="how" className="mt-16">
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
                {PERKS.map(({ name, icon, lit }) => (
                  <div
                    key={name}
                    className={cx(
                      'flex h-11 items-center gap-2.5 rounded-md px-1.5 text-small font-medium',
                      lit
                        ? 'bg-accent/13 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--accent)_50%,transparent)]'
                        : 'text-quiet',
                    )}
                  >
                    <PerkIcon plug={{ name, icon }} lit={lit} size="small" />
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
                  <span className="absolute -right-2.5 -bottom-2.5 grid size-9 place-items-center rounded-full border-3 border-well bg-good text-ground">
                    <ThumbsUp size={16} aria-hidden />
                  </span>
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
            Everything stays in your browser. Export a file whenever you want to share or keep it.
          </InfoCard>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-2.5 border-t border-line/60 pt-6">
          <p className="mr-2 text-small text-quiet">Useful with it</p>
          {SITES.map(([name, url, tone]) => (
            <a
              key={name}
              href={url}
              target="_blank"
              rel="noreferrer"
              className={buttonClass({ look: 'outline', size: 'small' })}
            >
              <span data-tone={tone} aria-hidden className="size-3 rounded-sm bg-tone" />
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
