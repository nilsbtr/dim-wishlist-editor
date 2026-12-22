import { Menu } from '@base-ui/react/menu'
import { Link } from '@tanstack/react-router'
import { ArrowRight, Download, EllipsisVertical, Link2, Pencil, Trash2 } from 'lucide-react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import type { ListSummary } from '../../storage/overview.ts'
import { Badge } from '../../ui/badge.tsx'
import { buttonClass } from '../../ui/button.tsx'
import { cx } from '../../ui/classes.ts'
import { WeaponIcon } from '../../ui/game-icon.tsx'
import { Hint } from '../../ui/hint.tsx'
import { menuItemClass, popupClass } from '../../ui/popup.ts'
import { isOutdated } from '../publish/publish.ts'

const TONES = ['amber', 'blue', 'emerald', 'violet', 'rose', 'cyan']

/** Always the same for one wishlist, and evenly spread over many. */
function toneOf(id: string) {
  let sum = 7
  for (const letter of id) sum = (sum * 31 + letter.codePointAt(0)!) % 1_000_003
  return TONES[sum % TONES.length]
}

const day = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const DAY = 864e5

/** "yesterday" or "3 days ago", and the date once that is easier to grasp. */
function ago(time: number) {
  const days = Math.round(
    (new Date().setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / DAY,
  )
  return days < 14 ? relative.format(-days, 'day') : day.format(time)
}

interface ListCardProps {
  armory: Armory
  list: ListSummary
  onEdit: () => void
  onExport: () => void
  onDelete: () => void
}

export function ListCard({ armory, list, onEdit, onExport, onDelete }: ListCardProps) {
  const { id, name, description, weapons, rolls, preview, updatedAt } = list
  const shown = weapons > preview.length ? preview.slice(0, -1) : preview
  const rest = weapons - shown.length
  return (
    <article
      // Every wishlist keeps its color, wherever it is in the overview.
      data-tone={toneOf(id)}
      className="group sheen relative flex h-full flex-col overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:border-tone/45 hover:shadow-float"
    >
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-0.5 bg-linear-90 from-tone to-tone/30 opacity-60 transition-opacity group-hover:opacity-100"
      />
      <span
        aria-hidden
        className="absolute -top-24 -right-24 size-56 rounded-full bg-radial from-tone/25 to-transparent to-70% opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <div className="flex items-start gap-2">
        <h2 className="min-w-0 grow text-lead leading-7 font-semibold tracking-tight">
          <Link
            to="/lists/$listId"
            params={{ listId: id }}
            search={weapons > 0 ? { mine: true } : {}}
            className="line-clamp-2 outline-none after:absolute after:inset-0 after:z-1 after:rounded-xl after:-outline-offset-2 focus-visible:after:outline-2 focus-visible:after:outline-ink"
          >
            {name}
          </Link>
        </h2>
        {list.published && <LinkState outdated={isOutdated(list)} />}
        <Menu.Root>
          <Menu.Trigger
            aria-label={`Actions for ${name}`}
            className={buttonClass({ look: 'icon', size: 'small' }, 'relative z-2 -mt-1 -mr-2')}
          >
            <EllipsisVertical size={17} />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner align="end" sideOffset={4} className="z-50">
              <Menu.Popup className={cx(popupClass, 'min-w-44 py-1')}>
                <Menu.Item className={menuItemClass} onClick={onEdit}>
                  <Pencil size={16} /> Edit details
                </Menu.Item>
                <Menu.Item className={menuItemClass} onClick={onExport}>
                  <Download size={16} /> Export
                </Menu.Item>
                <Menu.Separator className="my-1 h-px bg-line" />
                <Menu.Item className={cx(menuItemClass, 'text-trash')} onClick={onDelete}>
                  <Trash2 size={16} /> Delete
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
      {description && (
        <p className="mt-1 line-clamp-2 text-small text-pretty text-quiet">{description}</p>
      )}

      <div className="mt-4 mb-5 flex h-11 items-center gap-1.5">
        {preview.length === 0 && <span className="text-small text-quiet">No weapons yet</span>}
        {shown.map((hash) => {
          const weapon = armory.weapon(hash)
          return (
            weapon && (
              <WeaponIcon
                key={hash}
                icon={weapon.icon}
                watermark={armory.catalog.watermarks[weapon.watermark ?? -1]}
                rarity={weapon.rarity}
                className="size-11 min-w-0 shrink"
              />
            )
          )
        })}
        {rest > 0 && (
          <span className="grid size-11 min-w-0 shrink place-items-center rounded-md border border-dashed text-note font-medium text-quiet tabular-nums">
            +{rest}
          </span>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-2">
        <Badge tone="plain">{plural(weapons, 'weapon')}</Badge>
        <Badge tone="plain">{plural(rolls, 'roll')}</Badge>
        <span className="ml-auto flex items-center gap-1.5 text-note whitespace-nowrap text-quiet transition-colors group-hover:text-ink">
          <time dateTime={new Date(updatedAt).toISOString()} title={day.format(updatedAt)}>
            {ago(updatedAt)}
          </time>
          <ArrowRight
            size={14}
            aria-hidden
            className="transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </div>
    </article>
  )
}

/** Tells whether DIM can load the newest version of a published wishlist. */
function LinkState({ outdated }: { outdated: boolean }) {
  const text = outdated
    ? 'DIM still loads the list without your last changes.'
    : 'DIM can load the newest version from the link.'
  return (
    <Hint text={text} side="top">
      <Badge tone={outdated ? 'amber' : 'emerald'} className="relative z-2 mt-0.5">
        <Link2 size={14} aria-hidden />
        {outdated ? 'Link outdated' : 'Linked'}
        <span className="sr-only">. {text}</span>
      </Badge>
    </Hint>
  )
}
