import { DatabaseSync } from 'node:sqlite'

import { describe, expect, it, vi } from 'vite-plus/test'

import type { Roll } from '../src/domain/roll.ts'
import { diffRolls, revertRolls } from '../src/domain/sharing/changes.ts'
import { hashOf } from '../src/domain/sharing/keys.ts'
import { LIMITS, PROTOCOL } from '../src/domain/sharing/limits.ts'
import { nextPortion, rebase } from '../src/domain/sharing/merge.ts'
import {
  type Change,
  type Person,
  readContent,
  readToBrowser,
  type Request,
  type ToBrowser,
  type ToServer,
} from '../src/domain/sharing/messages.ts'
import {
  editRandomly,
  makeRoll,
  type Random,
  randomFrom,
} from '../src/domain/sharing/random-edits.ts'
import { type Connection, RoomLogic, type Store, type Visitor } from './room.ts'

/** The same SQL as at Cloudflare, but in memory. */
function openStore(): Store {
  const database = new DatabaseSync(':memory:')
  return {
    sql: <T>(query: string, ...values: (string | number | null)[]) =>
      database.prepare(query).all(...values) as T[],
    transaction: (run) => {
      database.exec('BEGIN')
      try {
        const result = run()
        database.exec('COMMIT')
        return result
      } catch (error) {
        database.exec('ROLLBACK')
        throw error
      }
    },
  }
}

class Socket implements Connection {
  visitor: Visitor | undefined
  isOpen = true
  /** What the server has said, oldest first. */
  heard: ToBrowser[] = []

  send(text: string) {
    const message = readToBrowser(text)
    if (!message) throw new Error(`The browser would not understand this: ${text.slice(0, 200)}`)
    this.heard.push(message)
  }

  close() {
    this.isOpen = false
  }
}

const KEYS = { owner: 'the-owner', edit: 'the-link', view: 'the-view-link' }

async function openRoom() {
  const store = openStore()
  const sockets: Socket[] = []
  const clock = { now: Date.UTC(2026, 11, 23) }
  const room = new RoomLogic(
    store,
    () => sockets.filter(({ isOpen }) => isOpen),
    () => clock.now,
  )
  const ask = (request: Omit<Request, 'protocol'> & Record<string, unknown>) =>
    room.answer({ protocol: PROTOCOL, ...request } as Request)
  const create = async () =>
    ask({
      do: 'create',
      owner: await hashOf(KEYS.owner),
      edit: await hashOf(KEYS.edit),
      view: await hashOf(KEYS.view),
    })
  const connect = () => {
    const socket = new Socket()
    sockets.push(socket)
    return socket
  }
  const say = (socket: Socket, message: ToServer) => room.receive(socket, JSON.stringify(message))
  const enter = async (client: string, key = KEYS.edit, since = 0, person: Person = {}) => {
    const socket = connect()
    await say(socket, { type: 'hello', protocol: PROTOCOL, key, client, since, person })
    return socket
  }
  expect(await create()).toEqual({ json: '{}' })
  return { store, room, clock, sockets, ask, create, connect, say, enter }
}
type Room = Awaited<ReturnType<typeof openRoom>>

const only = <T extends ToBrowser['type']>(socket: Socket, type: T) =>
  socket.heard.filter((message): message is ToBrowser & { type: T } => message.type === type)

const add = (id: number, weapon: number, roll: Roll): Change => ({
  id,
  weapon,
  steps: [{ do: 'add', roll, after: null }],
})

/** A browser as the app is one: it edits at once, and sends when it can. */
class Browser {
  readonly sheets = new Map<number, Roll[]>()
  waiting: Change[] = []
  version = 0
  socket: Socket | undefined
  readonly #room: Room
  readonly #name: string
  #isWelcome = false
  #isSending = false
  #count = 0
  #outgoing: { socket: Socket; message: ToServer }[] = []
  readonly #past: { weapon: number; before: Roll[]; after: Roll[] }[] = []

  constructor(room: Room, name: string) {
    this.#room = room
    this.#name = name
  }

  #set(weapon: number, rolls: Roll[]) {
    if (rolls.length > 0) this.sheets.set(weapon, rolls)
    else this.sheets.delete(weapon)
  }

  #change(weapon: number, next: Roll[]) {
    const before = this.sheets.get(weapon) ?? []
    const steps = diffRolls(before, next)
    if (steps.length === 0) return
    this.#set(weapon, next)
    this.waiting.push({ id: ++this.#count, weapon, steps })
    this.#send()
  }

  edit(random: Random) {
    const weapon = 1 + random.below(3)
    const before = this.sheets.get(weapon) ?? []
    const after = editRandomly(random, before)
    this.#past.push({ weapon, before, after })
    this.#change(weapon, after)
  }

  undo() {
    const change = this.#past.pop()
    if (!change) return
    const now = this.sheets.get(change.weapon) ?? []
    this.#change(change.weapon, revertRolls(now, change.before, change.after))
  }

  connect() {
    this.#isWelcome = false
    this.#isSending = false
    this.socket = this.#room.connect()
    this.#outgoing.push({
      socket: this.socket,
      message: {
        type: 'hello',
        protocol: PROTOCOL,
        key: KEYS.edit,
        client: this.#name,
        since: this.version,
        person: {},
      },
    })
  }

  /** The browser no longer hears anything. What it has sent may still arrive, or not. */
  lose(random: Random) {
    if (random.below(2) === 0) this.#outgoing = []
    this.socket = undefined
  }

  #send() {
    if (!this.socket || !this.#isWelcome || this.#isSending || this.waiting.length === 0) return
    this.#isSending = true
    this.#outgoing.push({
      socket: this.socket,
      message: { type: 'change', changes: nextPortion(this.waiting) },
    })
  }

  /** One message arrives at the server. Returns whether there was one. */
  async deliver() {
    const next = this.#outgoing.shift()
    if (next) await this.#room.say(next.socket, next.message)
    return next !== undefined
  }

  /** One message arrives here. */
  hear() {
    const message = this.socket?.heard.shift()
    if (!message) return false
    if (message.type === 'welcome') {
      this.#isWelcome = true
      this.waiting = this.waiting.filter(({ id }) => id > message.last)
      this.#send()
    } else if (message.type === 'sheets') {
      for (const { weapon, rolls } of message.sheets)
        this.#set(weapon, rebase(weapon, rolls, this.waiting))
      this.version = message.version
    } else if (message.type === 'done') {
      this.waiting = this.waiting.filter(({ id }) => id > message.id)
      this.version = message.version
      this.#isSending = false
      this.#send()
    } else if (message.type === 'refused') throw new Error(`Refused: ${message.reason}`)
    return true
  }
}

describe('several browsers', () => {
  it('always end up with the same wishlist, whatever happens to the connection', async () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const random = randomFrom(seed)
      const room = await openRoom()
      const browsers = ['a', 'b', 'c', 'd'].map((name) => new Browser(room, name))
      for (let turn = 0; turn < 400; turn += 1) {
        // Nobody types that fast for that long.
        room.clock.now += 200
        const browser = random.pick(browsers)
        const what = random.below(20)
        if (what < 5) browser.edit(random)
        else if (what === 5) browser.undo()
        else if (what === 6 && browser.socket) browser.lose(random)
        else if (!browser.socket) browser.connect()
        else if (what % 2 === 0) await browser.deliver()
        else browser.hear()
      }

      for (const browser of browsers) if (!browser.socket) browser.connect()
      let isBusy = true
      while (isBusy) {
        isBusy = false
        room.clock.now += 1000
        for (const browser of browsers)
          if ((await browser.deliver()) || browser.hear()) isBusy = true
      }

      const answer = await room.ask({ do: 'read', key: KEYS.edit })
      const content = readContent('json' in answer ? answer.json : '')!
      const saved = new Map(content.sheets.map(({ weapon, rolls }) => [weapon, rolls]))
      expect(saved.size).toBeGreaterThan(0)
      for (const browser of browsers) {
        expect(browser.waiting, `seed ${seed}`).toEqual([])
        expect(browser.sheets, `seed ${seed}`).toEqual(saved)
        expect(browser.version).toBe(content.version)
      }
    }
  })

  it('never lose or repeat a change that was sent twice', async () => {
    const { enter, say, ask } = await openRoom()
    const first = await enter('a')
    const roll = makeRoll('1')
    const mine: Change = { id: 5, weapon: 7, steps: [{ do: 'set', id: '1', notes: 'Mine' }] }
    await say(first, { type: 'change', changes: [add(4, 7, roll), mine] })
    const other = await enter('b')
    await say(other, {
      type: 'change',
      changes: [{ id: 1, weapon: 7, steps: [{ do: 'set', id: '1', notes: 'Theirs' }] }],
    })
    // The answer got lost, so the browser sends it once more, together with something new.
    const again = await enter('a')
    expect(only(again, 'welcome')).toMatchObject([{ last: 5 }])
    await say(again, {
      type: 'change',
      changes: [mine, { id: 6, weapon: 7, steps: [{ do: 'set', id: '1', usage: 'PvE' }] }],
    })
    await say(again, { type: 'change', changes: [mine] })
    expect(only(again, 'done').map(({ id }) => id)).toEqual([6, 6])
    const answer = await ask({ do: 'read', key: KEYS.edit })
    expect(readContent('json' in answer ? answer.json : '')?.sheets).toEqual([
      { weapon: 7, rolls: [{ ...roll, notes: 'Theirs', usage: 'PvE' }] },
    ])
  })

  it('get only what is new after a pause, in portions that can be interrupted', async () => {
    const { enter, say } = await openRoom()
    const writer = await enter('a')
    const long = 'x'.repeat(9000)
    for (let weapon = 1; weapon <= 60; weapon += 1)
      await say(writer, {
        type: 'change',
        changes: [add(weapon, weapon, makeRoll(`${weapon}`, { notes: long }))],
      })
    expect(only(await enter('b', KEYS.edit, 58), 'sheets')).toMatchObject([
      { version: 60, sheets: [{ weapon: 59 }, { weapon: 60 }] },
    ])
    expect(only(await enter('c', KEYS.edit, 60), 'sheets')).toEqual([])

    const portions = only(await enter('d'), 'sheets')
    expect(portions.length).toBeGreaterThan(2)
    const [first] = portions
    const rest = only(await enter('e', KEYS.edit, first!.version), 'sheets')
    const weapons = [first!, ...rest].flatMap(({ sheets }) => sheets.map(({ weapon }) => weapon))
    expect(weapons).toEqual(Array.from({ length: 60 }, (_, index) => index + 1))
  })

  it('share name and description', async () => {
    const { enter, say, ask } = await openRoom()
    const [one, other] = [await enter('a'), await enter('b')]
    await say(one, {
      type: 'change',
      changes: [{ id: 1, details: { name: 'Raid drops', description: 'For us' } }],
    })
    await say(other, { type: 'change', changes: [{ id: 1, details: { description: 'New' } }] })
    expect(only(one, 'sheets')).toMatchObject([
      { details: { name: 'Raid drops', description: 'New' } },
    ])
    expect(only(await enter('c'), 'sheets')).toMatchObject([
      { version: 2, sheets: [], details: { name: 'Raid drops', description: 'New' } },
    ])
    const answer = await ask({ do: 'read', key: KEYS.edit })
    expect(readContent('json' in answer ? answer.json : '')?.details.name).toBe('Raid drops')
  })
})

describe('the room', () => {
  const reasons = (socket: Socket) => only(socket, 'refused').map(({ reason }) => reason)

  it('lets nobody in without the right key', async () => {
    const { enter, say, ask, connect } = await openRoom()
    const stranger = await enter('a', 'guessed')
    expect(reasons(stranger)).toEqual(['gone'])
    expect(stranger.isOpen).toBe(false)
    expect(await ask({ do: 'read', key: 'guessed' })).toEqual({ refused: 'gone' })
    // Nor somebody who does not even try.
    const silent = connect()
    await say(silent, { type: 'change', changes: [add(1, 1, makeRoll('1'))] })
    expect(reasons(silent)).toEqual(['gone'])
    const answer = await ask({ do: 'read', key: KEYS.edit })
    expect(readContent('json' in answer ? answer.json : '')?.sheets).toEqual([])
  })

  it('only listens to its owner about the links and the end', async () => {
    const { enter, ask, create, room } = await openRoom()
    const [owner, guest] = [await enter('a', KEYS.owner), await enter('b')]
    expect(await ask({ do: 'stop', key: KEYS.edit })).toEqual({ refused: 'gone' })
    const fake = { do: 'reset', edit: 'x', view: 'x' } as const
    for (const key of [KEYS.edit, KEYS.view])
      expect(await ask({ ...fake, key })).toEqual({ refused: 'gone' })
    expect(await create()).toEqual({ refused: 'failed' })

    const viewer = await enter('c', KEYS.view)
    const [edit, view] = [await hashOf('new-link'), await hashOf('new-view-link')]
    expect(await ask({ do: 'reset', key: KEYS.owner, edit, view })).toEqual({ json: '{}' })
    expect([guest, viewer].map(reasons)).toEqual([['gone'], ['gone']])
    expect(reasons(await enter('c', KEYS.view))).toEqual(['gone'])
    expect(owner.isOpen).toBe(true)
    expect(only(owner, 'people').at(-1)?.people).toEqual([])
    expect(reasons(await enter('b'))).toEqual(['gone'])
    const back = await enter('b', 'new-link')
    expect(only(back, 'welcome')).toHaveLength(1)

    expect(await ask({ do: 'stop', key: KEYS.owner })).toEqual({ json: '{}' })
    expect([owner, back].map(reasons)).toEqual([['gone'], ['gone']])
    expect(reasons(await enter('a', KEYS.owner))).toEqual(['gone'])
    expect(room.nextLook()).toBeUndefined()
  })

  it('lets nobody change anything with the view link', async () => {
    const { enter, say, ask } = await openRoom()
    const [writer, viewer] = [await enter('a'), await enter('b', KEYS.view)]
    expect(only(viewer, 'welcome')).toMatchObject([{ role: 'view' }])
    const [mine, theirs] = [makeRoll('mine'), makeRoll('theirs')]
    await say(viewer, { type: 'change', changes: [add(1, 1, theirs)] })
    await say(viewer, { type: 'change', changes: [{ id: 2, details: { name: 'Mine now' } }] })
    expect(reasons(viewer)).toEqual(['failed', 'failed'])
    await say(writer, { type: 'change', changes: [add(1, 1, mine)] })
    expect(only(viewer, 'sheets')).toMatchObject([{ version: 1, sheets: [{ rolls: [mine] }] }])

    const answer = await ask({ do: 'read', key: KEYS.view })
    const content = readContent('json' in answer ? answer.json : '')
    expect(content).toMatchObject({ role: 'view', version: 1, sheets: [{ rolls: [mine] }] })
    expect(content?.details.name).toBeUndefined()
    expect(await ask({ do: 'stop', key: KEYS.view })).toEqual({ refused: 'gone' })
  })

  it('tells everybody who else is here and what they have open', async () => {
    const { enter, say, connect } = await openRoom()
    const one = await enter('a', KEYS.edit, 0, { name: 'Alex' })
    const other = await enter('b', KEYS.view, 0, { weapon: 7 })
    const seenBy = (socket: Socket) => only(socket, 'people').at(-1)?.people
    expect(seenBy(one)).toEqual([{ weapon: 7 }])
    expect(seenBy(other)).toEqual([{ name: 'Alex' }])
    await say(one, { type: 'here', person: { name: 'Kim', weapon: 9 } })
    expect(seenBy(one)).toEqual([{ weapon: 7 }])
    expect(seenBy(other)).toEqual([{ name: 'Kim', weapon: 9 }])
    await say(one, { type: 'here', person: { name: 'x'.repeat(LIMITS.person + 1) } })
    expect(seenBy(other)).toEqual([{ name: 'Kim', weapon: 9 }])

    const stranger = connect()
    await say(stranger, { type: 'here', person: { name: 'Eve' } })
    expect(reasons(stranger)).toEqual(['gone'])
    expect(seenBy(other)).toEqual([{ name: 'Kim', weapon: 9 }])
  })

  it('never stores a key or a name', async () => {
    const { store, enter, say } = await openRoom()
    await enter('a', KEYS.owner, 0, { name: 'Alex' })
    const socket = await enter('b')
    await say(socket, { type: 'change', changes: [add(1, 1, makeRoll('1'))] })
    const stored = ['meta', 'clients', 'sheets'].map((table) => store.sql(`SELECT * FROM ${table}`))
    expect(stored.map((rows) => rows.length)).toEqual([1, 1, 1])
    const secrets = new RegExp([...Object.values(KEYS), 'Alex'].join('|'))
    expect(JSON.stringify(stored)).not.toMatch(secrets)
  })

  it('refuses what is broken, and changes nothing then', async () => {
    const { enter, say, room, ask } = await openRoom()
    const socket = await enter('a')
    const broken = [
      '',
      'null',
      '{"type":"change"}',
      '{"type":"change","changes":[]}',
      '{"type":"change","changes":[{"id":1,"weapon":-1,"steps":[]}]}',
      '{"type":"change","changes":[{"id":1,"weapon":1,"steps":[{"do":"set","id":"1","perks":{"one":[1]}}]}]}',
      `"${'x'.repeat(LIMITS.message)}"`,
    ]
    for (const text of broken) await room.receive(socket, text)
    expect(reasons(socket)).toHaveLength(broken.length)
    const notes = 'x'.repeat(LIMITS.notes + 1)
    await say(socket, { type: 'change', changes: [add(1, 1, makeRoll('1', { notes }))] })
    expect(reasons(socket).at(-1)).toBe('too-large')
    const answer = await ask({ do: 'read', key: KEYS.edit })
    expect(readContent('json' in answer ? answer.json : '')).toMatchObject({ version: 0 })
  })

  it('has a limit for the whole wishlist, but lets it shrink', async () => {
    const { enter, say, clock, store } = await openRoom()
    const socket = await enter('a')
    const notes = 'x'.repeat(LIMITS.notes)
    const many = (weapon: number) =>
      Array.from({ length: 45 }, (_, index) => makeRoll(`${weapon}-${index}`, { notes }))
    for (let weapon = 1; weapon <= 7; weapon += 1) {
      clock.now += 1000
      await say(socket, {
        type: 'change',
        changes: [{ id: weapon, weapon, steps: diffRolls([], many(weapon)) }],
      })
    }
    // The seventh does not fit any more.
    expect(only(socket, 'done')).toHaveLength(6)
    expect(reasons(socket)).toEqual(['too-large'])
    await say(socket, {
      type: 'change',
      changes: [{ id: 8, weapon: 1, steps: [{ do: 'remove', id: '1-0' }] }],
    })
    expect(only(socket, 'done')).toHaveLength(7)
    const [{ size, real } = { size: 0, real: 1 }] = store.sql<{ size: number; real: number }>(
      // The brackets around them do not count.
      'SELECT size, (SELECT sum(length(rolls) - 2) FROM sheets) AS real FROM meta',
    )
    expect(size).toBe(real)
  })

  it('slows down somebody who sends too much', async () => {
    const { enter, room, clock } = await openRoom()
    const socket = await enter('a')
    const change = (id: number) =>
      JSON.stringify({ type: 'change', changes: [add(id, 1, makeRoll(`${id}`))] })
    for (let id = 1; id <= 150; id += 1) await room.receive(socket, change(id))
    expect(new Set(reasons(socket))).toEqual(new Set(['busy']))
    const before = only(socket, 'done').length
    expect(before).toBeLessThan(150)
    clock.now += 5000
    await room.receive(socket, change(151))
    expect(only(socket, 'done')).toHaveLength(before + 1)
  })

  it('counts a browser once, and has room for only so many', async () => {
    const { enter } = await openRoom()
    const first = await enter('0')
    await enter('0')
    expect(first.isOpen).toBe(false)
    let last = first
    for (let index = 1; index < LIMITS.people; index += 1) last = await enter(`${index}`)
    expect(only(last, 'people').at(-1)?.people).toHaveLength(LIMITS.people - 1)
    expect(reasons(await enter('late'))).toEqual(['busy'])
  })

  it('tells an app from another day so', async () => {
    const { connect, room, ask } = await openRoom()
    const socket = connect()
    const hello = {
      type: 'hello',
      protocol: PROTOCOL + 1,
      key: KEYS.edit,
      client: 'a',
      since: 0,
      person: {},
    }
    await room.receive(socket, JSON.stringify(hello))
    expect(only(socket, 'refused')).toMatchObject([{ reason: 'version', protocol: PROTOCOL }])
    expect(await ask({ do: 'read', key: KEYS.edit, protocol: 0 })).toEqual({ refused: 'version' })
  })

  it('goes away a year after the last visit', async () => {
    const { enter, clock, room } = await openRoom()
    const day = 864e5
    clock.now += 300 * day
    await enter('a')
    expect(room.nextLook()).toBe(clock.now + 365 * day)
    clock.now += 364 * day
    expect(room.nextLook()).toBeDefined()
    clock.now += 2 * day
    expect(room.nextLook()).toBeUndefined()
  })

  it('pauses when the free limits of the day are used up', async () => {
    const { store, enter, say } = await openRoom()
    const socket = await enter('a')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { sql } = store
    store.sql = (query, ...values) => {
      if (!query.trim().startsWith('SELECT'))
        throw new Error('Exceeded allowed rows written in Durable Objects free tier.')
      return sql(query, ...values)
    }
    await say(socket, { type: 'change', changes: [add(1, 1, makeRoll('1'))] })
    expect(reasons(socket)).toEqual(['paused'])
    // Nothing is lost, it only has to be sent again.
    store.sql = sql
    await say(socket, { type: 'change', changes: [add(1, 1, makeRoll('1'))] })
    expect(only(socket, 'done')).toMatchObject([{ id: 1, version: 1 }])
    log.mockRestore()
  })
})
