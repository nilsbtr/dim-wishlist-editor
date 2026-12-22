import type { Armory } from './armory.ts'
import { findProblems, type RollBody } from './roll.ts'

/** What a player can look for among the rolls of a wishlist. A "problem" never shows up in DIM. */
export const ROLL_KINDS = ['good', 'trash', 'PvE', 'PvP', 'problem'] as const
export type RollKind = (typeof ROLL_KINDS)[number]

/** Kinds of one group are alternatives. A roll has to fit every group that is in use. */
const GROUPS: RollKind[][] = [['good', 'trash'], ['PvE', 'PvP'], ['problem']]

/** The rolls of a weapon that fit, in their order. Without any kinds that is all of them. */
export function filterRolls<T extends RollBody>(
  armory: Armory,
  weapon: number,
  rolls: T[],
  kinds: RollKind[],
): T[] {
  const wanted = GROUPS.map((group) => group.filter((kind) => kinds.includes(kind))).filter(
    (group) => group.length > 0,
  )
  if (wanted.length === 0) return rolls
  const problems = findProblems(armory, weapon, rolls)
  return rolls.filter(({ verdict, usage }, index) =>
    wanted.every((group) =>
      group.some((kind) =>
        kind === 'problem' ? problems[index] !== undefined : kind === verdict || kind === usage,
      ),
    ),
  )
}
