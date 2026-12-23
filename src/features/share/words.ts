import type { Person, Refusal } from '../../domain/sharing/messages.ts'
import type { Connection } from '../../storage/session.ts'

const time = new Intl.DateTimeFormat('en', { timeStyle: 'short' })
/** The free limits of the server start again at midnight UTC. */
export const nextDay = () => time.format(new Date().setUTCHours(24, 0, 0, 0))

export const VIEW_ONLY =
  'You can look at this wishlist, but not change it. Duplicate it to go on with a copy of your own.'

/** Whoever wants to be known has a name, the others are only counted. */
export function sayWhoIsHere(others: Person[]) {
  if (others.length === 0) return 'Only you are here'
  const names = others.flatMap(({ name }) => name ?? []).slice(0, others.length > 2 ? 1 : 2)
  const rest = others.length - names.length
  if (names.length === 0) return rest === 1 ? 'Somebody is here too' : `${rest} others are here too`
  if (rest > 0) names.push(rest === 1 ? 'somebody else' : `${rest} others`)
  return `${names.join(' and ')} ${others.length === 1 ? 'is' : 'are'} here too`
}

/** How a shared wishlist stands with the server, in one or two sentences. */
export function describeConnection(connection: Connection | undefined, canEdit: boolean): string {
  if (!connection) return 'Connecting to the others.'
  const { status, isWaiting } = connection
  const goOn = canEdit ? ' You can go on, your changes are sent later.' : ''
  return {
    online: isWaiting ? 'Sending your changes.' : 'Everything is up to date.',
    offline: `The server cannot be reached.${goOn}`,
    paused: `The server has reached its limit for today. You can go on, your changes are sent after ${nextDay()}.`,
    'too-large':
      'The wishlist has become too large to share. Your last changes stay in this browser until you make it smaller.',
    outdated: 'There is a new version of this app. Reload the page to go on together.',
  }[status]
}

/** Why something about sharing did not work. */
export const PROBLEMS: Record<Refusal | 'offline', string> = {
  offline: 'The server could not be reached. Check your connection and try again.',
  failed: 'The server refused the request. Please try again.',
  busy: 'That was too much at once. Try again in a minute.',
  paused: `The server has reached its limit for today. Try again after ${nextDay()}.`,
  'too-large':
    'This wishlist is too large to share. All rolls together can take up to 3 MB, and a note up to 10,000 characters.',
  version: 'There is a new version of this app. Reload the page and try again.',
  gone: 'The wishlist is no longer shared.',
}
