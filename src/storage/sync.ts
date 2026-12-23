import { diffRolls } from '../domain/sharing/changes.ts'
import { PROTOCOL } from '../domain/sharing/limits.ts'
import { nextPortion, rebase } from '../domain/sharing/merge.ts'
import {
  type Person,
  readToBrowser,
  type Refusal,
  type ToBrowser,
  type ToServer,
} from '../domain/sharing/messages.ts'
import { db, type Share } from './db.ts'
import type { Connection, ListSession } from './session.ts'
import { forgetShare, readName } from './share.ts'
import { SYNC_URL } from './sync-server.ts'

/** Quick edits, such as typing, travel together. */
const GATHER_MS = 250
/** Nobody has to see every letter of a name, or every weapon that is only passed by. */
const INTRODUCE_MS = 700
/** How long to wait before the next attempt, the longer the more have failed. */
const RETRY_MS = [1000, 2000, 5000, 15_000, 30_000, 60_000]
/** A connection that lasts so long has worked. */
const STABLE_MS = 30_000
/** The server never takes longer to answer, unless the connection is dead. */
const ANSWER_MS = 15_000
/** How often to find out whether it is. */
const CHECK_MS = 45_000
/** Sending that takes longer is worth a word. */
const PATIENCE_MS = 1000
/** How long a page that was left goes on sending. */
const LINGER_MS = 10_000

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** The limits of the server start again at midnight UTC. Not all browsers should be back at once. */
const untilMidnight = () => 864e5 - (Date.now() % 864e5) + Math.random() * 3e5

const waitingFor = (list: string) => db.outbox.where('list').equals(list)

/** Why a connection has ended. With another key it starts again at once. */
type End = 'lost' | 'left' | 'gone' | 'outdated' | 'new-key'

/**
 * Keeps one shared wishlist the same as on the server. Everything goes through the database: local
 * changes are read from the outbox there, and what arrives is written there. So nothing gets lost
 * when the page closes, and only one tab of the browser has to talk to the server.
 */
class Sync {
  readonly #session: ListSession
  readonly #list: string
  #holders = 0
  #stop: AbortController | undefined
  #socket: WebSocket | undefined
  #isWelcome = false
  #isSending = false
  #expectAnswer: (() => void) | undefined
  /** The key of the current connection, and the way to end that. */
  #visitKey: string | undefined
  #finish: ((end: End) => void) | undefined
  /** What the others know about this browser. */
  #introduced: string | undefined
  /** The server did not want the last changes, so only further ones are worth another try. */
  #isTooLarge = false
  #notBefore = 0
  #connection: Connection = { status: 'offline', people: [], isWaiting: false }
  #timer: ReturnType<typeof setTimeout> | undefined
  #patience: ReturnType<typeof setTimeout> | undefined
  #introduction: ReturnType<typeof setTimeout> | undefined

  constructor(session: ListSession) {
    this.#session = session
    this.#list = session.getState().list.id
  }

  get isHeld() {
    return this.#holders > 0
  }

  /** Stays connected until the function that it returns is called. */
  hold() {
    this.#holders += 1
    this.#start()
    let isHeld = true
    return () => {
      if (!isHeld) return
      isHeld = false
      this.#holders -= 1
      void this.#leave()
    }
  }

  #start() {
    if (this.#stop) return
    const stop = new AbortController()
    this.#stop = stop
    const { signal } = stop
    navigator.locks
      // The next tab goes on as soon as this one is closed.
      .request(`sync-${this.#list}`, { signal }, () => this.#lead(signal))
      .catch((error: unknown) => {
        if (!signal.aborted) console.error('Could not keep the wishlist up to date', error)
      })
      .finally(() => {
        if (this.#stop === stop) this.#stop = undefined
      })
    this.#session.askForConnection()
  }

  /** What was changed right before still has a moment to arrive. */
  async #leave() {
    const end = Date.now() + LINGER_MS
    while (this.#holders === 0 && this.#session.isLeading && Date.now() < end) {
      if ((await waitingFor(this.#list).count()) === 0) break
      await sleep(GATHER_MS)
    }
    if (this.#holders === 0) this.#stop?.abort()
  }

  /** Runs in one tab at a time, and connects again and again. */
  async #lead(signal: AbortSignal) {
    this.#session.isLeading = true
    let failures = 0
    try {
      while (!signal.aborted) {
        const share = await db.shares.get(this.#list)
        if (!share) return
        const start = Date.now()
        const end = await this.#visit(share, signal)
        if (end === 'gone') await forgetShare(this.#session)
        if (end === 'gone' || end === 'left') return
        if (end === 'new-key') continue
        this.#report({ status: end === 'lost' ? 'offline' : end, people: [] })
        await this.#reportWaiting()
        if (end === 'outdated') {
          await until(signal)
          return
        }
        failures = Date.now() - start > STABLE_MS ? 0 : failures + 1
        await until(signal, RETRY_MS[Math.min(failures, RETRY_MS.length) - 1] ?? 0)
      }
    } finally {
      this.#session.isLeading = false
      this.#session.setConnection(undefined)
    }
  }

  /** One connection, from its start to its end. */
  #visit(share: Share, signal: AbortSignal) {
    return new Promise<End>((resolve) => {
      if (!navigator.onLine) {
        resolve('lost')
        return
      }
      const socket = new WebSocket(`${SYNC_URL?.replace(/^http/, 'ws')}/lists/${share.room}`)
      const over = new AbortController()
      let deadline: ReturnType<typeof setTimeout> | undefined
      const finish = (end: End) => {
        if (over.signal.aborted) return
        over.abort()
        clearTimeout(deadline)
        clearInterval(checking)
        clearTimeout(this.#timer)
        this.#timer = undefined
        clearTimeout(this.#introduction)
        this.#socket = undefined
        this.#expectAnswer = undefined
        this.#finish = undefined
        this.#isWelcome = false
        this.#isSending = false
        socket.close()
        resolve(end)
      }
      // Without an answer the connection is dead, even if the browser does not know it yet.
      const expectAnswer = () => {
        deadline ??= setTimeout(() => finish('lost'), ANSWER_MS)
      }
      this.#expectAnswer = expectAnswer
      this.#finish = finish
      this.#visitKey = share.key
      const check = () => {
        if (document.visibilityState !== 'visible' || !this.#isWelcome) return
        expectAnswer()
        socket.send('ping')
      }
      const checking = setInterval(check, CHECK_MS)
      const options = { signal: over.signal }

      expectAnswer()
      signal.addEventListener('abort', () => finish('left'), options)
      window.addEventListener('offline', () => finish('lost'), options)
      document.addEventListener('visibilitychange', check, options)
      socket.addEventListener(
        'open',
        () => {
          const { key, client, version } = share
          const person = this.#person()
          this.#socket = socket
          this.#introduced = JSON.stringify(person)
          this.#say({ type: 'hello', protocol: PROTOCOL, key, client, since: version, person })
        },
        options,
      )

      let work = Promise.resolve()
      const hear = async (text: string) => {
        if (over.signal.aborted) return
        const message = readToBrowser(text)
        const end = message ? await this.#hear(message) : 'outdated'
        if (end) finish(end)
      }
      // The last message can say why it closes.
      const end = () => void (work = work.then(() => finish('lost')))
      socket.addEventListener('close', end, options)
      socket.addEventListener('error', end, options)
      socket.addEventListener(
        'message',
        ({ data }: MessageEvent<string>) => {
          clearTimeout(deadline)
          deadline = undefined
          if (data === 'pong') return
          // One after the other, because each of them builds on those before.
          work = work
            .then(() => hear(data))
            .catch((error: unknown) => {
              console.error('Could not take over what others changed', error)
              finish('lost')
            })
        },
        options,
      )
    })
  }

  #say(message: ToServer) {
    this.#socket?.send(JSON.stringify(message))
    this.#expectAnswer?.()
  }

  /** Returns why the connection has to end, if it does. */
  async #hear(message: ToBrowser): Promise<End | undefined> {
    if (message.type === 'welcome') {
      await this.#confirm(message.last)
      this.#isWelcome = true
      this.#isTooLarge = false
      this.#notBefore = 0
      const isWaiting = (await waitingFor(this.#list).count()) > 0
      this.#report({ status: 'online', isWaiting })
      void this.#send()
      this.introduce()
    } else if (message.type === 'done') {
      await this.#confirm(message.id, message.version)
      this.#isSending = false
      this.#report({ status: 'online' })
      void this.#send()
    } else if (message.type === 'sheets') await this.#takeOver(message)
    else if (message.type === 'people') this.#report({ people: message.people })
    else return this.#obey(message.reason, message.protocol)
    return undefined
  }

  #obey(reason: Refusal, protocol: number): End | undefined {
    this.#isSending = false
    if (reason === 'gone') return 'gone'
    // The server is updated with the app. If it is the older one, that only takes a moment.
    if (reason === 'version') return protocol > PROTOCOL ? 'outdated' : 'lost'
    if (!this.#isWelcome) return 'lost'
    if (reason === 'too-large') {
      this.#isTooLarge = true
      this.#report({ status: 'too-large', isWaiting: true })
      return undefined
    }
    const pause = reason === 'paused' ? untilMidnight() : ANSWER_MS
    this.#notBefore = Date.now() + pause
    if (reason === 'paused') this.#report({ status: 'paused', isWaiting: true })
    this.#sendIn(pause)
    return undefined
  }

  /** Forgets the changes that have arrived. */
  #confirm(last: number, version?: number) {
    return db.transaction('rw', db.shares, db.outbox, async () => {
      await waitingFor(this.#list)
        .and(({ id }) => id <= last)
        .delete()
      if (version !== undefined) await db.shares.update(this.#list, { version })
    })
  }

  /** Writes what others changed into the database, with the own changes on top. */
  async #takeOver({ version, sheets, details }: ToBrowser & { type: 'sheets' }) {
    const id = this.#list
    const changed: number[] = []
    const tables = [db.lists, db.sheets, db.shares, db.outbox]
    await db.transaction('rw', tables, async () => {
      const [list, waiting, records] = await Promise.all([
        db.lists.get(id),
        waitingFor(id).toArray(),
        db.sheets.bulkGet(sheets.map(({ weapon }): [string, number] => [id, weapon])),
      ])
      // It was deleted in another tab.
      if (!list || (await db.shares.update(id, { version })) === 0) return
      const sums = { weapons: list.weapons, rolls: list.rolls }
      const gone = new Set<number>()
      for (const [index, sheet] of sheets.entries()) {
        const { weapon } = sheet
        const before = records[index]?.rolls ?? []
        const rolls = rebase(weapon, sheet.rolls, waiting)
        // After a lost connection these can be the own changes.
        if (diffRolls(before, rolls).length === 0) continue
        changed.push(weapon)
        if (rolls.length > 0) await db.sheets.put({ list: id, weapon, rolls })
        else {
          await db.sheets.delete([id, weapon])
          gone.add(weapon)
        }
        sums.weapons += Math.sign(rolls.length) - Math.sign(before.length)
        sums.rolls += rolls.length - before.length
      }
      const own = waiting.flatMap((change) => ('details' in change ? [change.details] : []))
      const texts = details && Object.assign({ ...details }, ...own)
      const isRenamed =
        texts && (texts.name !== list.name || texts.description !== list.description)
      if (changed.length === 0 && !isRenamed) return
      await db.lists.put({
        ...list,
        ...texts,
        ...sums,
        recent: (list.recent ?? []).filter((weapon) => !gone.has(weapon)),
        updatedAt: Date.now(),
      })
    })
    if (changed.length > 0 || details) await this.#session.refresh(changed)
  }

  #person(): Person {
    const [name, weapon] = [readName(), this.#session.openWeapon]
    return { ...(name && { name }), ...(weapon !== undefined && { weapon }) }
  }

  /** Lets the others know what has changed about this browser. */
  introduce() {
    clearTimeout(this.#introduction)
    this.#introduction = setTimeout(() => {
      const person = this.#person()
      const text = JSON.stringify(person)
      if (!this.#isWelcome || text === this.#introduced) return
      this.#introduced = text
      this.#say({ type: 'here', person })
    }, INTRODUCE_MS)
  }

  /** There is something new to send. */
  flush() {
    const key = this.#session.getState().share?.key
    if (this.#finish && key !== undefined && key !== this.#visitKey) {
      this.#finish('new-key')
      return
    }
    this.#isTooLarge = false
    if (this.#isWelcome) this.#sendIn(Math.max(GATHER_MS, this.#notBefore - Date.now()))
    else if (this.#session.isLeading) void this.#reportWaiting()
  }

  #sendIn(ms: number) {
    clearTimeout(this.#timer)
    this.#timer = setTimeout(() => void this.#send(), ms)
  }

  async #send() {
    if (!this.#isWelcome || this.#isSending || this.#isTooLarge || Date.now() < this.#notBefore)
      return
    const socket = this.#socket
    this.#isSending = true
    const waiting = await waitingFor(this.#list).toArray()
    // The connection may be another one by now.
    if (this.#socket !== socket) return
    if (waiting.length === 0) {
      this.#isSending = false
      clearTimeout(this.#patience)
      this.#patience = undefined
      this.#report({ isWaiting: false })
      return
    }
    this.#patience ??= setTimeout(() => this.#report({ isWaiting: true }), PATIENCE_MS)
    const changes = nextPortion(waiting).map((change) => {
      const { list: _, ...rest } = change
      return rest
    })
    this.#say({ type: 'change', changes })
  }

  async #reportWaiting() {
    const count = await waitingFor(this.#list).count()
    if (!this.#isWelcome) this.#report({ isWaiting: count > 0 })
  }

  #report(news: Partial<Connection>) {
    const next = { ...this.#connection, ...news }
    const isSame = (Object.keys(next) as (keyof Connection)[]).every(
      (key) => next[key] === this.#session.getState().connection?.[key],
    )
    this.#connection = next
    if (!isSame) this.#session.setConnection(next)
  }
}

/** Waits for some time, or until there is a reason to try again. Without a time until the end. */
function until(signal: AbortSignal, ms?: number) {
  return new Promise<void>((resolve) => {
    const over = new AbortController()
    const finish = () => {
      over.abort()
      clearTimeout(timer)
      resolve()
    }
    const timer = ms === undefined ? undefined : setTimeout(finish, ms)
    const options = { signal: over.signal }
    signal.addEventListener('abort', finish, options)
    if (ms === undefined) return
    window.addEventListener('online', finish, options)
    document.addEventListener(
      'visibilitychange',
      () => document.visibilityState === 'visible' && finish(),
      options,
    )
  })
}

const syncs = new WeakMap<ListSession, Sync>()
function syncOf(session: ListSession) {
  const sync = syncs.get(session) ?? new Sync(session)
  syncs.set(session, sync)
  return sync
}

/** Tells the others what is open here. */
export const introduce = (session: ListSession) => syncOf(session).introduce()

/** Keeps a shared wishlist up to date until the function that it returns is called. */
export const stayInSync = (session: ListSession) => syncOf(session).hold()

/** Sends what was just saved, also from a page that does not show the wishlist. */
export async function sendChanges(session: ListSession) {
  const sync = syncOf(session)
  if (sync.isHeld) sync.flush()
  else if ((await waitingFor(session.getState().list.id).count()) > 0)
    setTimeout(sync.hold(), LINGER_MS / 2)
}
