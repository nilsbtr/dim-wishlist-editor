import type { Armory } from '../armory.ts'
import { assignSockets, hasUnmatched, type Perks, type RollContent, type Verdict } from '../roll.ts'

/** DIM's code for "every weapon". */
const WILDCARD = -69420
const LINE =
  /^dimwishlist:item=(?<item>-?\d+)(?:&perks=)?(?<perks>[\d|,]*)(?:#notes:)?(?<notes>[^|]*)/

export interface ParsedList {
  name: string
  description: string
  rolls: RollContent[]
  /** Lines that were read. */
  lines: number
  /** Lines without an equivalent in the editor, by reason. */
  skipped: { weapon: number; wildcard: number; format: number }
  /** Rolls that contain perks the weapon does not have. */
  unmatched: number
}

/** Lines that belong together: same weapon, verdict and notes, directly below each other. */
interface Block {
  weapon: number
  verdict: Verdict
  notes: string
  rows: number[][]
}

/** Our own export writes the usage in front of the notes. */
function splitUsage(notes: string): { usage: string; notes: string } {
  const match = /^(PvE|PvP)(?:: |$)/.exec(notes)
  return match ? { usage: match[1]!, notes: notes.slice(match[0].length) } : { usage: '', notes }
}

/** Reads a DIM wish list the way DIM does, and turns its lines back into editable rolls. */
export function parseWishlist(armory: Armory, text: string): ParsedList {
  const skipped = { weapon: 0, wildcard: 0, format: 0 }
  const blocks: Block[] = []
  let name = ''
  let description = ''
  let lines = 0
  let blockNotes = ''
  let current: Block | undefined

  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    if (line.startsWith('//notes:')) {
      blockNotes = line.slice(8).split('|')[0]!
      current = undefined
      continue
    }
    if (line === '' || line.startsWith('//')) {
      // With Windows line endings DIM does not see an empty line, so the notes stay valid.
      if (raw === '' || line !== '') blockNotes = ''
      current = undefined
      continue
    }
    const label = /^@?(title|description):(.+)$/.exec(line)
    if (label) {
      // A file can contain many titles. The first one names the whole list.
      if (label[1] === 'title') name ||= label[2]!.trim()
      else description ||= label[2]!.trim()
      continue
    }

    const groups = LINE.exec(line)?.groups
    if (!groups) {
      skipped.format++
      continue
    }
    lines++
    const item = Number(groups.item)
    if (item === WILDCARD) {
      skipped.wildcard++
      continue
    }
    const weapon = Math.abs(item)
    if (!armory.weapon(weapon)) {
      skipped.weapon++
      continue
    }
    const verdict = item < 0 ? 'trash' : 'good'
    const notes = (groups.notes!.length > 1 ? groups.notes! : blockNotes)
      .replaceAll(String.raw`\n`, '\n')
      .trim()
    if (current?.weapon !== weapon || current.verdict !== verdict || current.notes !== notes) {
      current = { weapon, verdict, notes, rows: [] }
      blocks.push(current)
    }
    const perks = groups.perks!.split(/[,|]/).map(Number).filter(Boolean)
    current.rows.push([...new Set(perks.map((hash) => armory.baseOf(hash)))])
  }

  const rolls: RollContent[] = []
  const known = new Set<string>()
  for (const { weapon, verdict, notes, rows } of blocks) {
    const placed = rows.map((row) => {
      const sockets = assignSockets(
        armory,
        weapon,
        row.map((perk) => [perk]),
      )
      return new Map(row.map((perk, index) => [sockets[index]!, perk]))
    })
    for (const perks of regroup(placed)) {
      // The same roll twice would never show up in DIM.
      const key = `${weapon};${JSON.stringify(
        Object.entries(perks).map(([socket, hashes]) => [socket, hashes.toSorted((a, b) => a - b)]),
      )}`
      if (known.has(key)) continue
      known.add(key)
      rolls.push({ weapon, verdict, ...splitUsage(notes), perks })
    }
  }
  const unmatched = rolls.filter((roll) => hasUnmatched(armory, roll)).length
  return { name, description, rolls, lines, skipped, unmatched }
}

/**
 * Folds single combinations back into rolls with alternatives. Two rolls merge when they differ in
 * exactly one socket, so the result always stands for the same combinations as before.
 */
export function regroup(rows: Map<number, number>[]): Perks[] {
  let rolls = rows.map((row) => new Map([...row].map(([socket, hash]) => [socket, [hash]])))
  const sockets = [...new Set(rows.flatMap((row) => [...row.keys()]))].toSorted((a, b) => b - a)

  for (let before = Infinity; rolls.length < before;) {
    before = rolls.length
    for (const socket of sockets) {
      const merged = new Map<string, Map<number, number[]>>()
      for (const roll of rolls) {
        const others = [...roll]
          .filter(([key]) => key !== socket)
          .toSorted(([a], [b]) => a - b)
          .map(([key, hashes]) => `${key}:${hashes.toSorted((a, b) => a - b).join()}`)
        // Rolls that leave this socket open are more general and must stay separate.
        const key = `${roll.has(socket)}|${others.join(';')}`
        const same = merged.get(key)
        const hashes = roll.get(socket)
        if (!same) merged.set(key, roll)
        else if (hashes) same.set(socket, [...new Set([...same.get(socket)!, ...hashes])])
      }
      rolls = [...merged.values()]
    }
  }
  return rolls.map((roll) => Object.fromEntries(roll))
}
