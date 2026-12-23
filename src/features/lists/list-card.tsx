import { Link } from '@tanstack/react-router'
import { ArrowRight, CopyPlus, Download, Link2, Pencil, Plus, Trash2, Users } from 'lucide-react'

import type { Armory } from '../../domain/armory.ts'
import { plural } from '../../domain/labels.ts'
import { mayEdit } from '../../domain/sharing/roles.ts'
import type { ListSummary } from '../../storage/overview.ts'
import { SYNC_URL } from '../../storage/sync-server.ts'
import { Action, ActionMenu } from '../../ui/action-menu.tsx'
import { Badge } from '../../ui/badge.tsx'
import { Info } from '../../ui/info.tsx'
import { isOutdated } from '../publish/publish.ts'
import { ViewOnly } from '../share/view-only.tsx'
import { WeaponStrip } from './weapon-strip.tsx'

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
  onShare: () => void
  onDuplicate: () => void
  onExport: () => void
  onDelete: () => void
}

export function ListCard(props: ListCardProps) {
  const canEdit = mayEdit(props.list.shared)
  const { armory, list, onEdit, onShare, onDuplicate, onExport, onDelete } = props
  const { id, name, description, weapons, rolls, preview, updatedAt } = list
  return (
    <article className="group sheen relative flex h-full flex-col overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:border-accent/45 hover:shadow-float">
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-0.5 bg-linear-90 from-accent to-accent/25 opacity-65 transition-opacity group-hover:opacity-100"
      />
      <span
        aria-hidden
        className="absolute -top-24 -right-24 size-56 rounded-full bg-radial from-accent/20 to-transparent to-70% opacity-0 transition-opacity duration-300 group-hover:opacity-100"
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
        <ActionMenu label={`Actions for ${name}`} className="relative z-2 -mt-1 -mr-2">
          {canEdit && (
            <Action icon={Pencil} onClick={onEdit}>
              Edit details
            </Action>
          )}
          {SYNC_URL && (
            <Action icon={Users} onClick={onShare}>
              Share
            </Action>
          )}
          <Action icon={CopyPlus} onClick={onDuplicate}>
            Duplicate
          </Action>
          <Action icon={Download} onClick={onExport}>
            Export
          </Action>
          <Action icon={Trash2} danger onClick={onDelete}>
            Delete
          </Action>
        </ActionMenu>
      </div>
      {description && (
        <p className="mt-1 line-clamp-2 text-small text-pretty text-quiet">{description}</p>
      )}
      {(list.shared || list.published) && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {list.shared && (canEdit ? <SharedState /> : <ViewOnly className="relative z-2" />)}
          {list.published && <LinkState outdated={isOutdated(list)} />}
        </div>
      )}

      {/* At the end of the card, so the weapons of all cards in a row line up. */}
      <div className="mt-auto pt-4.5">
        {weapons > 0 ? (
          <WeaponStrip armory={armory} weapons={preview} total={weapons} />
        ) : (
          <p className="flex items-center gap-2.5 text-small font-medium text-quiet transition-colors group-hover:text-ink">
            <span className="grid size-10 place-items-center rounded-md border border-dashed">
              <Plus size={18} aria-hidden />
            </span>
            {canEdit ? 'Choose your first weapon' : 'Nothing in it yet'}
          </p>
        )}
      </div>
      <p className="mt-4 flex items-center justify-between gap-3 text-note whitespace-nowrap text-quiet">
        <span className="truncate">
          {weapons > 0
            ? `${plural(rolls, 'roll')} on ${plural(weapons, 'weapon')}`
            : 'No rolls yet'}
        </span>
        <span className="flex items-center gap-1.5 transition-colors group-hover:text-ink">
          <time dateTime={new Date(updatedAt).toISOString()} title={day.format(updatedAt)}>
            {ago(updatedAt)}
          </time>
          <ArrowRight
            size={14}
            aria-hidden
            className="transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </p>
    </article>
  )
}

const SharedState = () => (
  <Info
    about="Sharing"
    text="Everybody who has its link can work on this wishlist."
    side="top"
    className="relative z-2 flex rounded-full"
  >
    <Badge>
      <Users size={14} aria-hidden />
      Shared
    </Badge>
  </Info>
)

/** Tells whether DIM can load the newest version of a published wishlist. */
function LinkState({ outdated }: { outdated: boolean }) {
  const text = outdated
    ? 'DIM still loads the list without your last changes.'
    : 'DIM can load the newest version from the link.'
  return (
    <Info
      about="The link of this wishlist"
      text={text}
      side="top"
      className="relative z-2 flex rounded-full"
    >
      <Badge tone={outdated ? 'amber' : 'emerald'}>
        <Link2 size={14} aria-hidden />
        {outdated ? 'Link outdated' : 'Linked'}
      </Badge>
    </Info>
  )
}
