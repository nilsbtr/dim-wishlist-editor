import type { Roll } from '../roll.ts'
import { applySteps, type RollFields, type RollStep } from './changes.ts'
import { LIMITS, sizeOf } from './limits.ts'
import type { Change } from './messages.ts'

/**
 * The rolls of a weapon as this browser shows them: those of the server, and on top the own
 * changes that it has not confirmed yet.
 */
export const rebase = (weapon: number, rolls: Roll[], waiting: Change[]) =>
  applySteps(
    rolls,
    waiting.flatMap((change) =>
      'steps' in change && change.weapon === weapon ? change.steps : [],
    ),
  )

/** As many changes as fit into one message, and at least one. */
export function nextPortion<T extends Change>(waiting: T[]): T[] {
  let size = 0
  const end = waiting.findIndex((change, index) => {
    size += sizeOf(change)
    return index > 0 && size > LIMITS.portion
  })
  return end < 0 ? waiting : waiting.slice(0, end)
}

const fieldsOf = (steps: RollStep[]) => {
  const [step, another] = steps
  return step?.do === 'set' && !another ? step : undefined
}

/**
 * Whether a change makes the one right before it superfluous, because it sets the same fields once
 * more. Otherwise every letter of a note would wait for the server on its own.
 */
export function replaces(later: Change, earlier: Change): boolean {
  if ('details' in later)
    return 'details' in earlier && Object.keys(earlier.details).every((key) => key in later.details)
  if ('details' in earlier || later.weapon !== earlier.weapon) return false
  const [now, before] = [fieldsOf(later.steps), fieldsOf(earlier.steps)]
  if (!now || !before || now.id !== before.id) return false
  const covers = (own: object = {}, other: object = {}) =>
    Object.keys(other).every((key) => key in own)
  const [mine, theirs]: RollFields[] = [now, before]
  return covers(mine, theirs) && covers(mine?.perks, theirs?.perks)
}
