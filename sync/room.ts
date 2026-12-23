import type { Roll } from '../src/domain/roll.ts'
import { applySteps } from '../src/domain/sharing/changes.ts'
import { hashOf } from '../src/domain/sharing/keys.ts'
import { LIMITS, PROTOCOL } from '../src/domain/sharing/limits.ts'
import {
  type Change,
  type Details,
  type Person,
  readToServer,
  type Refusal,
  type Request,
  type ToBrowser,
  type ToServer,
} from '../src/domain/sharing/messages.ts'
import { mayEdit, type Role, ROLES } from '../src/domain/sharing/roles.ts'

type Value = string | number | null

/** The database of one room. */
export interface Store {
  sql: <T>(query: string, ...values: Value[]) => T[]
  /** Everything in it happens, or nothing. */
  transaction: <T>(run: () => T) => T
}

/** What is known about somebody who proved to have a key. It has to survive while the room sleeps. */
export interface Visitor {
  role: Role
  client: string
  person: Person
}

/** One open browser. */
export interface Connection {
  visitor: Visitor | undefined
  send: (text: string) => void
  close: () => void
}

interface Meta {
  /** Goes up with every change. */
  version: number
  /** The characters of all rolls together. */
  size: number
  name: string
  description: string
  /** The version of name and description. */
  details: number
  /** Hashes of the keys. */
  owner: string
  edit: string
  view: string
  /** The day of the last visit. */
  used: number
}

const DAY = 864e5
/** A wishlist that nobody opened for so long is deleted. */
const YEAR = 365 * DAY
/** Browsers whose last change is remembered. */
const CLIENTS = 500

/** A pause of a second is worth ten messages, and some more can come at once. */
const [BURST, PER_SECOND] = [100, 10]

class TooLarge extends Error {}

/** The free plan stops writing for the rest of the day. */
const isPaused = (error: unknown) => /free tier|exceeded/i.test(String(error))

/**
 * One shared wishlist: who may do what, the newest state of each weapon, and everybody who has it
 * open. It knows nothing about Cloudflare, so the tests can run it too.
 */
export class RoomLogic {
  readonly #store: Store
  /** Everybody who is connected right now. */
  readonly #connections: () => Connection[]
  readonly #now: () => number
  readonly #budgets = new WeakMap<Connection, { left: number; at: number }>()

  constructor(store: Store, connections: () => Connection[], now: () => number = Date.now) {
    this.#store = store
    this.#connections = connections
    this.#now = now
  }

  /** Undefined if nobody shares a wishlist here. */
  #meta(): Meta | undefined {
    const { sql } = this.#store
    // Asking for a room must not create anything.
    const tables = sql(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'meta'`)
    return tables.length > 0 ? sql<Meta>('SELECT * FROM meta')[0] : undefined
  }

  /** Answers a request with JSON, or says why not. */
  async answer(request: Request): Promise<{ json: string } | { refused: Refusal }> {
    try {
      const answer = await this.#answer(request)
      return answer.startsWith('{') ? { json: answer } : { refused: answer as Refusal }
    } catch (error) {
      console.error(error)
      return { refused: isPaused(error) ? 'paused' : 'failed' }
    }
  }

  async #answer(request: Request): Promise<string> {
    if (request.protocol !== PROTOCOL) return 'version' satisfies Refusal
    if (request.do === 'create') return this.#create(request)
    const [meta, hash] = [this.#meta(), await hashOf(request.key)]
    const role = roleOf(meta, hash)
    if (!meta || !role) return 'gone'
    if (request.do === 'read') return this.#read(meta, role)
    if (role !== 'owner') return 'gone'
    if (request.do === 'reset') {
      this.#store.sql('UPDATE meta SET edit = ?, view = ?', request.edit, request.view)
      this.#dismiss(({ role: other }) => other !== 'owner')
      this.announce()
    } else this.close()
    return '{}'
  }

  #create({ owner, edit, view }: Request & { do: 'create' }) {
    // Nobody can take over a room, not even whoever knows its name.
    if (this.#meta()) return 'failed'
    const { sql, transaction } = this.#store
    transaction(() => {
      sql(`CREATE TABLE sheets (
        weapon INTEGER PRIMARY KEY, rolls TEXT NOT NULL, version INTEGER NOT NULL
      )`)
      sql(`CREATE TABLE clients (
        id TEXT PRIMARY KEY, last INTEGER NOT NULL, seen INTEGER NOT NULL
      ) WITHOUT ROWID`)
      sql(`CREATE TABLE meta (
        version INTEGER NOT NULL, size INTEGER NOT NULL,
        name TEXT NOT NULL, description TEXT NOT NULL, details INTEGER NOT NULL,
        owner TEXT NOT NULL, edit TEXT NOT NULL, view TEXT NOT NULL, used INTEGER NOT NULL
      )`)
      sql(`INSERT INTO meta VALUES (0, 0, '', '', 0, ?, ?, ?, ?)`, owner, edit, view, this.#now())
    })
    return '{}'
  }

  /** The rolls are already JSON, so nothing has to be read and written again. */
  #read(meta: Meta, role: Role) {
    const rows = this.#store.sql<Row>(`SELECT weapon, rolls FROM sheets WHERE rolls <> '[]'`)
    return `{"role":"${role}","version":${meta.version},"details":${detailsOf(meta)},"sheets":[${rows.map(toJson).join()}]}`
  }

  /** Ends the sharing for everybody. */
  close() {
    this.#dismiss(() => true)
    const { sql, transaction } = this.#store
    transaction(() => {
      for (const table of ['sheets', 'clients', 'meta']) sql(`DROP TABLE IF EXISTS ${table}`)
    })
  }

  #dismiss(isMeant: (visitor: Visitor) => boolean) {
    for (const connection of this.#connections())
      if (connection.visitor && isMeant(connection.visitor)) refuse(connection, 'gone')
  }

  /** When to look again whether anybody still needs the wishlist. Undefined if nobody does. */
  nextLook(): number | undefined {
    const meta = this.#meta()
    const end = meta && meta.used + YEAR
    return end && end > this.#now() ? end : undefined
  }

  /** Handles a message. Returns whether it was the first visit of the day. */
  async receive(connection: Connection, text: string): Promise<boolean> {
    try {
      if (!this.#hasBudget(connection)) refuse(connection, 'busy')
      else {
        const message = text.length <= LIMITS.message ? readToServer(text) : undefined
        if (message?.type === 'hello') return await this.#welcome(connection, message)
        if (!message) refuse(connection, connection.visitor ? 'too-large' : 'failed')
        else if (message.type === 'here') this.#move(connection, message.person)
        else this.#change(connection, message.changes)
      }
    } catch (error) {
      if (!(error instanceof TooLarge)) console.error(error)
      refuse(
        connection,
        error instanceof TooLarge ? 'too-large' : isPaused(error) ? 'paused' : 'failed',
      )
    }
    return false
  }

  #hasBudget(connection: Connection) {
    const now = this.#now()
    const { left, at } = this.#budgets.get(connection) ?? { left: BURST, at: now }
    const budget = Math.min(BURST, left + ((now - at) / 1000) * PER_SECOND)
    this.#budgets.set(connection, { left: Math.max(0, budget - 1), at: now })
    return budget >= 1
  }

  async #welcome(connection: Connection, hello: ToServer & { type: 'hello' }) {
    if (hello.protocol !== PROTOCOL) {
      refuse(connection, 'version')
      return false
    }
    const hash = await hashOf(hello.key)
    const meta = this.#meta()
    const role = roleOf(meta, hash)
    if (!meta || !role) {
      refuse(connection, 'gone')
      return false
    }
    const { client, person } = hello
    const others = this.#visitors().filter(({ visitor }) => visitor.client !== client)
    if (others.length >= LIMITS.people) {
      refuse(connection, 'busy')
      return false
    }
    // An older connection of the same browser only looks as if it were still there.
    for (const other of this.#connections())
      if (other !== connection && other.visitor?.client === client) {
        other.visitor = undefined
        other.close()
      }
    connection.visitor = { role, client, person }
    send(connection, { type: 'welcome', role, last: this.#lastOf(client) })
    // A browser that is ahead has seen something that is lost here.
    this.#catchUp(connection, meta, hello.since > meta.version ? 0 : hello.since)
    this.announce()

    const isNewDay = this.#now() - meta.used > DAY
    if (isNewDay) this.#store.sql('UPDATE meta SET used = ?', this.#now())
    return isNewDay
  }

  /** Somebody opened another weapon, or goes by another name. */
  #move(connection: Connection, person: Person) {
    if (!connection.visitor) refuse(connection, 'gone')
    else {
      connection.visitor = { ...connection.visitor, person }
      this.announce()
    }
  }

  #lastOf(client: string) {
    const { sql } = this.#store
    return sql<{ last: number }>('SELECT last FROM clients WHERE id = ?', client)[0]?.last ?? 0
  }

  /** Sends every weapon that has changed since a version, in portions that can be interrupted. */
  #catchUp(connection: Connection, meta: Meta, since: number) {
    const { version, details } = meta
    if (since === version) return
    const rows = this.#store.sql<Row>(
      'SELECT weapon, rolls, version FROM sheets WHERE version > ? ORDER BY version',
      since,
    )
    let news = details > since ? `,"details":${detailsOf(meta)}` : ''
    let portion: Row[] = []
    let size = 0
    const flush = (upTo: number) => {
      connection.send(
        `{"type":"sheets","version":${upTo},"sheets":[${portion.map(toJson).join()}]${news}}`,
      )
      ;[portion, size, news] = [[], 0, '']
    }
    for (const row of rows) {
      // The rest of this version is still missing.
      if (size > 0 && size + row.rolls.length > LIMITS.portion) flush(row.version - 1)
      portion.push(row)
      size += row.rolls.length
    }
    flush(version)
  }

  #change(connection: Connection, changes: Change[]) {
    const [meta, { visitor }] = [this.#meta(), connection]
    if (!meta || !visitor) {
      refuse(connection, 'gone')
      return
    }
    // The app does not even offer it.
    if (!mayEdit(visitor.role)) {
      refuse(connection, 'failed')
      return
    }
    const { sql, transaction } = this.#store
    const { client } = visitor
    const last = this.#lastOf(client)
    const fresh = changes.filter(({ id }) => id > last).toSorted((a, b) => a.id - b.id)
    const id = fresh.at(-1)?.id
    if (id === undefined) {
      send(connection, { type: 'done', id: last, version: meta.version })
      return
    }

    const old = new Map<number, string>()
    const sheets = new Map<number, Roll[]>()
    const before = { name: meta.name, description: meta.description }
    let details: Details = before
    for (const change of fresh)
      if ('details' in change) details = { ...details, ...change.details }
      else {
        const { weapon, steps } = change
        const stored =
          old.get(weapon) ??
          sql<Row>('SELECT rolls FROM sheets WHERE weapon = ?', weapon)[0]?.rolls ??
          '[]'
        old.set(weapon, stored)
        sheets.set(weapon, applySteps(sheets.get(weapon) ?? (JSON.parse(stored) as Roll[]), steps))
      }

    const rows = [...sheets]
      .map(([weapon, rolls]) => ({ weapon, rolls: JSON.stringify(rolls) }))
      .filter(({ weapon, rolls }) => rolls !== old.get(weapon))
    const news = { ...before, ...details }
    const hasNews = news.name !== meta.name || news.description !== meta.description
    const size = rows.reduce(
      (sum, { weapon, rolls }) => sum + rolls.length - old.get(weapon)!.length,
      meta.size,
    )
    // Making a list smaller is always fine.
    if (size > meta.size && size > LIMITS.list) throw new TooLarge()
    if (rows.some(({ rolls }) => rolls.length > LIMITS.sheet)) throw new TooLarge()
    const isNew = rows.length > 0 || hasNews
    const version = meta.version + (isNew ? 1 : 0)
    transaction(() => {
      for (const { weapon, rolls } of rows)
        sql(
          `INSERT INTO sheets VALUES (?, ?, ?)
          ON CONFLICT (weapon) DO UPDATE SET rolls = excluded.rolls, version = excluded.version`,
          weapon,
          rolls,
          version,
        )
      if (last === 0) this.#forgetClients()
      sql(
        `INSERT INTO clients VALUES (?, ?, ?)
        ON CONFLICT (id) DO UPDATE SET last = excluded.last, seen = excluded.seen`,
        client,
        id,
        this.#now(),
      )
      if (isNew)
        sql(
          'UPDATE meta SET version = ?, size = ?, name = ?, description = ?, details = ?',
          version,
          size,
          news.name,
          news.description,
          hasNews ? version : meta.details,
        )
    })

    send(connection, { type: 'done', id, version })
    if (!isNew) return
    const text = `{"type":"sheets","version":${version},"sheets":[${rows.map(toJson).join()}]${hasNews ? `,"details":${detailsOf(news)}` : ''}}`
    for (const other of this.#visitors())
      if (other.connection !== connection) other.connection.send(text)
  }

  /** Makes room for a new browser, if there are very many. */
  #forgetClients() {
    this.#store.sql(
      `DELETE FROM clients WHERE id IN (
        SELECT id FROM clients ORDER BY seen DESC LIMIT -1 OFFSET ?
      )`,
      CLIENTS - 1,
    )
  }

  #visitors() {
    return this.#connections().flatMap((connection) =>
      connection.visitor ? [{ connection, visitor: connection.visitor }] : [],
    )
  }

  /** Tells everybody who else is here. */
  announce() {
    const visitors = this.#visitors()
    for (const { connection } of visitors) {
      const others = visitors.filter((other) => other.connection !== connection)
      send(connection, { type: 'people', people: others.map(({ visitor }) => visitor.person) })
    }
  }
}

interface Row {
  weapon: number
  rolls: string
  version: number
}

const detailsOf = ({ name, description }: Pick<Meta, 'name' | 'description'>) =>
  JSON.stringify({ ...(name && { name }), description })

const toJson = ({ weapon, rolls }: Pick<Row, 'weapon' | 'rolls'>) =>
  `{"weapon":${weapon},"rolls":${rolls}}`

function roleOf(meta: Meta | undefined, hash: string): Role | undefined {
  return meta && ROLES.find((role) => meta[role] === hash)
}

const send = (connection: Connection, message: ToBrowser) =>
  connection.send(JSON.stringify(message))

/** Only somebody who may stay hears about it and goes on. */
function refuse(connection: Connection, reason: Refusal) {
  send(connection, { type: 'refused', reason, protocol: PROTOCOL })
  if (reason !== 'gone' && reason !== 'version' && connection.visitor) return
  connection.visitor = undefined
  connection.close()
}
