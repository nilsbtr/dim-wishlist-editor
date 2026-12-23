import { type ErrorComponentProps, Link, useNavigate, useRouter } from '@tanstack/react-router'
import { CloudOff, Eye, Link2Off, type LucideIcon, RefreshCw, Users } from 'lucide-react'
import { useState } from 'react'

import { plural } from '../../domain/labels.ts'
import type { Refusal } from '../../domain/sharing/messages.ts'
import { mayEdit } from '../../domain/sharing/roles.ts'
import { type Found, joinList, ShareError } from '../../storage/share.ts'
import { Button, buttonClass } from '../../ui/button.tsx'
import { Notice } from '../../ui/notice.tsx'
import { MissingPage } from '../../ui/surfaces.tsx'
import { nextDay } from './words.ts'

/** Where the link of a shared wishlist leads to: what it is, and whether to have it. */
export function JoinPage({ found }: { found: Exclude<Found, { list: string }> }) {
  const { details, sheets, role } = found.content
  const rolls = sheets.reduce((sum, sheet) => sum + sheet.rolls.length, 0)
  const navigate = useNavigate()
  const [state, setState] = useState<'opening' | 'failed'>()
  const open = async () => {
    setState('opening')
    try {
      const listId = await joinList(found)
      await navigate({
        to: '/lists/$listId',
        params: { listId },
        search: rolls > 0 ? { mine: true } : {},
        replace: true,
      })
    } catch (error) {
      console.error('Could not add the shared wishlist', error)
      setState('failed')
    }
  }
  return (
    <MissingPage
      icon={mayEdit(role) ? Users : Eye}
      title={details.name ?? 'A shared wishlist'}
      actions={
        <Button look="primary" disabled={state === 'opening'} onClick={() => void open()}>
          Open wishlist
        </Button>
      }
    >
      {details.description && (
        <span className="mb-3 line-clamp-4 block text-ink">{details.description}</span>
      )}
      <span className="block">
        {rolls > 0
          ? `${plural(rolls, 'roll')} on ${plural(sheets.length, 'weapon')}.`
          : 'It has no rolls yet.'}{' '}
        {mayEdit(role)
          ? 'Somebody shared this wishlist, so that you can work on it together. It is added to your wishlists, and everybody sees what you change.'
          : 'Somebody shared this wishlist, so that you can look at it. It is added to your wishlists and stays up to date, but you cannot change it.'}
      </span>
      {state === 'failed' && (
        <Notice look="error" className="mt-4 text-left">
          Your browser could not save this. Its storage may be full.
        </Notice>
      )}
    </MissingPage>
  )
}

type Reason = Refusal | 'offline'

const PROBLEMS: Partial<Record<Reason, [icon: LucideIcon, title: string, text: string]>> = {
  gone: [
    Link2Off,
    'This link no longer works',
    'It was replaced, the sharing has ended, or a part of the link is missing. Ask for a new one.',
  ],
  busy: [CloudOff, 'Too many visits at once', 'Wait a minute and try again.'],
  paused: [
    CloudOff,
    'Sharing takes a break',
    `The server has reached its limit for today. The link works again after ${nextDay()}.`,
  ],
  version: [
    RefreshCw,
    'There is a new version of this app',
    'Reload the page to open the wishlist.',
  ],
}
const UNREACHABLE = [
  CloudOff,
  'The server cannot be reached',
  'Check your connection and try again. The link itself may be fine.',
] as const

/** Says why a link leads nowhere, and what to do about it. */
export function JoinProblem({ error }: ErrorComponentProps) {
  const router = useRouter()
  const reason = error instanceof ShareError ? error.reason : 'failed'
  const [icon, title, text] = PROBLEMS[reason] ?? UNREACHABLE
  return (
    <MissingPage
      icon={icon}
      title={title}
      actions={
        <>
          {reason === 'gone' ? undefined : (
            <Button
              look="primary"
              onClick={() => (reason === 'version' ? location.reload() : void router.invalidate())}
            >
              {reason === 'version' ? 'Reload' : 'Try again'}
            </Button>
          )}
          <Link
            to="/lists"
            className={buttonClass({ look: reason === 'gone' ? 'primary' : 'outline' })}
          >
            Your wishlists
          </Link>
        </>
      }
    >
      {text}
    </MissingPage>
  )
}
