import * as z from 'zod'

import type { RollStep } from './changes.ts'
import { LIMITS, sizeOf } from './limits.ts'
import { ROLES } from './roles.ts'

/** What a browser and the sync server say to each other. Both check every message with this. */

const id = z.string().min(1).max(64)
const count = z.int().nonnegative()
const hash = z.int().positive()
const verdict = z.enum(['good', 'trash'])
const usage = z.string().max(LIMITS.usage)
const notes = z.string().max(LIMITS.notes)
const perks = z.record(z.string().regex(/^-?\d{1,4}$/), z.array(hash).max(1000))
const roll = z.object({ id, verdict, usage, notes, perks })

const step = z.discriminatedUnion('do', [
  z.object({ do: z.literal('add'), roll, after: id.nullable() }),
  z.object({ do: z.literal('move'), id, after: id.nullable() }),
  z.object({
    do: z.literal('set'),
    id,
    verdict: verdict.exactOptional(),
    usage: usage.exactOptional(),
    notes: notes.exactOptional(),
    perks: perks.exactOptional(),
  }),
  z.object({ do: z.literal('remove'), id }),
]) satisfies z.ZodType<RollStep>

/** What everybody shares besides the rolls. The export settings are personal. */
const details = z.object({
  name: z.string().min(1).max(LIMITS.name).exactOptional(),
  description: z.string().max(LIMITS.description).exactOptional(),
})
export type Details = z.infer<typeof details>

/** One edit. Its number is higher than that of every earlier edit in the same browser. */
const change = z.union([
  z.object({ id: count, weapon: hash, steps: z.array(step) }),
  z.object({ id: count, details }),
])
export type Change = z.infer<typeof change>

const sheet = z.object({ weapon: hash, rolls: z.array(roll) })
export type Sheet = z.infer<typeof sheet>

const role = z.enum(ROLES)

/** What the others get to see of somebody. It is never stored. */
const person = z.object({
  name: z.string().min(1).max(LIMITS.person).exactOptional(),
  /** The weapon that is open. */
  weapon: hash.exactOptional(),
})
export type Person = z.infer<typeof person>

const refusal = z.enum([
  /** The wishlist is no longer shared, or not with this key. */
  'gone',
  /** App and server are from different days. */
  'version',
  'too-large',
  /** Too many messages or people. */
  'busy',
  /** The free limits of the day are used up. */
  'paused',
  /** Not understood, or something broke. */
  'failed',
])
export type Refusal = z.infer<typeof refusal>

const toServer = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('hello'),
    protocol: count,
    key: id,
    /** The browser, so that a change that is sent twice only counts once. */
    client: id,
    /** The last version it has. */
    since: count,
    person,
  }),
  z.object({ type: z.literal('here'), person }),
  z.object({ type: z.literal('change'), changes: z.array(change).min(1) }),
])
export type ToServer = z.infer<typeof toServer>

const toBrowser = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('welcome'),
    role,
    /** The last change of this browser that has arrived. */
    last: count,
  }),
  /** What is new, up to this version. */
  z.object({
    type: z.literal('sheets'),
    version: count,
    sheets: z.array(sheet),
    details: details.exactOptional(),
  }),
  /** Everything up to this change has arrived. */
  z.object({ type: z.literal('done'), id: count, version: count }),
  z.object({ type: z.literal('refused'), reason: refusal, protocol: count }),
  /** Everybody else who has the wishlist open. */
  z.object({ type: z.literal('people'), people: z.array(person) }),
])
export type ToBrowser = z.infer<typeof toBrowser>

/** What does not need an open connection. */
const request = z.discriminatedUnion('do', [
  /** The server only ever gets to know hashes of the keys, until somebody uses one. */
  z.object({ do: z.literal('create'), protocol: count, owner: id, edit: id, view: id }),
  z.object({ do: z.literal('read'), protocol: count, key: id }),
  /** Makes the old links useless. */
  z.object({ do: z.literal('reset'), protocol: count, key: id, edit: id, view: id }),
  z.object({ do: z.literal('stop'), protocol: count, key: id }),
])
export type Request = z.infer<typeof request>

const content = z.object({
  role,
  version: count,
  details,
  sheets: z.array(sheet),
})
/** The whole wishlist, for somebody who has just got the link. */
export type Content = z.infer<typeof content>

/** Undefined for everything that is not a proper message. */
function reader<T>(type: z.ZodType<T>) {
  return (text: string): T | undefined => {
    try {
      return type.safeParse(JSON.parse(text)).data
    } catch {
      return undefined
    }
  }
}
export const readToServer = reader(toServer)
export const readToBrowser = reader(toBrowser)
export const readRequest = reader(request)
export const readContent = reader(content)
export const readRefusal = reader(z.object({ reason: refusal, protocol: count }))

/** Whether a wishlist is small enough to be shared. */
export const isShareable = (shared: Details, sheets: Sheet[]) =>
  details.safeParse(shared).success &&
  sheets.every((entry) => sheet.safeParse(entry).success && sizeOf(entry.rolls) <= LIMITS.sheet) &&
  sheets.reduce((sum, { rolls }) => sum + sizeOf(rolls), 0) <= LIMITS.list
