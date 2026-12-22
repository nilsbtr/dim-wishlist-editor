import type { Armory } from './armory.ts'
import { findProblems, type RollBody } from './roll.ts'

/**
 * What a player can look for among the rolls of a wishlist. A "problem" never shows up in DIM, "any"
 * marks every copy of its weapon.
 */
export const ROLL_KINDS = ['good', 'trash', 'PvE', 'PvP', 'problem', 'any'] as const
export type RollKind = (typeof ROLL_KINDS)[number]

/** Kinds of one group are alternatives. A roll has to fit every group that is in use. */
const GROUPS: RollKind[][] = [
  ['good', 'trash'],
  ['PvE', 'PvP'],
  ['problem', 'any'],
]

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
  return rolls.filter((roll, index) => {
    const isOf = (kind: RollKind) => {
      if (kind === 'problem') return problems[index] !== undefined
      if (kind === 'any') return isForAll(roll)
      return kind === roll.verdict || kind === roll.usage
    }
    return wanted.every((group) => group.some(isOf))
  })
}

/** Asks for nothing, so DIM marks every copy of the weapon. */
export const isForAll = ({ perks }: Pick<RollBody, 'perks'>) =>
  Object.values(perks).every((hashes) => hashes.length === 0)

/** Whether a roll has one perk for everything a search asks for. */
export function hasPicked({ perks }: Pick<RollBody, 'perks'>, asked: number[][]) {
  const picked = new Set(Object.values(perks).flat())
  return asked.length > 0 && asked.every((hashes) => hashes.some((hash) => picked.has(hash)))
}

/** The roll of a weapon that a player is looking for: the first that fits, best with the perks. */
export function rollFor<T extends RollBody>(
  armory: Armory,
  weapon: number,
  rolls: T[],
  kinds: RollKind[],
  asked: number[][],
): T | undefined {
  const fitting = filterRolls(armory, weapon, rolls, kinds)
  return fitting.find((roll) => hasPicked(roll, asked)) ?? fitting[0]
}
