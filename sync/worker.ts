import { DurableObject } from 'cloudflare:workers'

import { LIMITS, PROTOCOL } from '../src/domain/sharing/limits.ts'
import { readRequest, type Refusal } from '../src/domain/sharing/messages.ts'
import { type Connection, RoomLogic, type Visitor } from './room.ts'

interface Env {
  ROOMS: DurableObjectNamespace<Room>
  /** Wishlists that one visitor may share, and connections they may open, within a minute. */
  NEW_LISTS: RateLimit
  VISITS: RateLimit
  /** The sites that may connect, separated by spaces. */
  ORIGINS: string
  /** "eu" keeps all data in the European Union. That is not possible on a computer, there "local". */
  STORAGE: string
}

/** The address of a room: /lists/<its name> */
const ADDRESS = /^\/lists\/([\w-]{16,64})$/

/** Beside those that have proved who they are, some may be about to. */
const SOCKETS = LIMITS.people * 2

const STATUS: Record<Refusal, number> = {
  gone: 404,
  version: 409,
  'too-large': 413,
  busy: 429,
  paused: 503,
  failed: 400,
}

const refuse = (reason: Refusal) =>
  Response.json({ reason, protocol: PROTOCOL }, { status: STATUS[reason] })

/** Lets the app read the answer. */
function withAccess(response: Response, origin: string) {
  const headers = new Headers(response.headers)
  headers.set('Access-Control-Allow-Origin', origin)
  headers.set('Access-Control-Allow-Headers', 'Content-Type')
  headers.set('Access-Control-Max-Age', '86400')
  headers.set('Vary', 'Origin')
  headers.set('Cache-Control', 'no-store')
  return new Response(response.body, { status: response.status, headers })
}

/** Checks who asks and leads them to their room. */
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? ''
    if (!env.ORIGINS.split(' ').includes(origin)) return new Response('Forbidden', { status: 403 })
    const name = ADDRESS.exec(new URL(request.url).pathname)?.[1]
    if (!name) return new Response('Not found', { status: 404 })
    if (request.method === 'OPTIONS') return withAccess(new Response(null), origin)

    const isOpening = request.headers.get('Upgrade') === 'websocket'
    if (!isOpening && request.method !== 'POST') return new Response(null, { status: 405 })
    const visitor = { key: request.headers.get('CF-Connecting-IP') ?? '' }
    // Tests make more visits at once than anybody else.
    const isTooMuch = async (limit: RateLimit) =>
      env.STORAGE !== 'local' && !(await limit.limit(visitor)).success
    if (await isTooMuch(env.VISITS)) return withAccess(refuse('busy'), origin)

    const rooms = env.STORAGE === 'eu' ? env.ROOMS.jurisdiction('eu') : env.ROOMS
    const room = rooms.get(rooms.idFromName(name), { locationHint: 'weur' })
    if (isOpening) return room.fetch(request)

    if (Number(request.headers.get('Content-Length')) > LIMITS.portion)
      return withAccess(refuse('failed'), origin)
    const body = await request.text()
    if (readRequest(body)?.do === 'create' && (await isTooMuch(env.NEW_LISTS)))
      return withAccess(refuse('busy'), origin)
    return withAccess(await room.fetch(request.url, { method: 'POST', body }), origin)
  },
} satisfies ExportedHandler<Env>

/** Connects one shared wishlist to its database and to the browsers that have it open. */
export class Room extends DurableObject<Env> {
  readonly #connections = new WeakMap<WebSocket, Connection>()
  readonly #logic: RoomLogic

  constructor(context: DurableObjectState, env: Env) {
    super(context, env)
    const { storage } = context
    this.#logic = new RoomLogic(
      {
        sql: <T>(query: string, ...values: unknown[]) =>
          storage.sql.exec(query, ...values).toArray() as T[],
        transaction: (run) => storage.transactionSync(run),
      },
      () => context.getWebSockets().map((socket) => this.#connection(socket)),
    )
    // Browsers ask now and then whether the connection still works. That wakes up nobody.
    context.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  /** What is known about a visitor is kept with the connection, so the room can sleep. */
  #connection(socket: WebSocket): Connection {
    const known = this.#connections.get(socket)
    if (known) return known
    let visitor = socket.deserializeAttachment() as Visitor | undefined
    const connection: Connection = {
      get visitor() {
        return visitor ?? undefined
      },
      set visitor(next) {
        visitor = next
        socket.serializeAttachment(next ?? null)
      },
      send: (text) => {
        // It can be on its way out.
        if (socket.readyState === WebSocket.OPEN) socket.send(text)
      },
      close: () => socket.close(1000),
    }
    this.#connections.set(socket, connection)
    return connection
  }

  override async fetch(request: Request) {
    if (request.headers.get('Upgrade') === 'websocket') {
      if (this.ctx.getWebSockets().length >= SOCKETS) return refuse('busy')
      const { 0: browser, 1: socket } = new WebSocketPair()
      this.ctx.acceptWebSocket(socket)
      return new Response(null, { status: 101, webSocket: browser })
    }
    const question = readRequest(await request.text())
    if (!question) return refuse('failed')
    const answer = await this.#logic.answer(question)
    if ('refused' in answer) return refuse(answer.refused)
    if (question.do === 'create') await this.#lookLater()
    if (question.do === 'stop') await this.ctx.storage.deleteAll()
    return new Response(answer.json, { headers: { 'Content-Type': 'application/json' } })
  }

  override async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    const text = typeof message === 'string' ? message : ''
    if (await this.#logic.receive(this.#connection(socket), text)) await this.#lookLater()
  }

  override webSocketClose(socket: WebSocket) {
    this.#leave(socket)
  }

  override webSocketError(socket: WebSocket) {
    this.#leave(socket)
  }

  #leave(socket: WebSocket) {
    const connection = this.#connection(socket)
    if (!connection.visitor) return
    connection.visitor = undefined
    this.#logic.announce()
  }

  /** Once a year, or when nobody has been here for that long. */
  override async alarm() {
    if (this.#logic.nextLook() !== undefined) {
      await this.#lookLater()
      return
    }
    this.#logic.close()
    await this.ctx.storage.deleteAll()
  }

  async #lookLater() {
    const at = this.#logic.nextLook()
    if (at !== undefined) await this.ctx.storage.setAlarm(at)
  }
}
