import { createHash, randomUUID } from 'node:crypto'
import { createServer, type IncomingMessage } from 'node:http'

/**
 * Stands in for GitHub, so the tests publish nothing. It is as strict as the real one about what
 * the app must send. Every sign-in creates a new account.
 */
export const FAKE_GITHUB = 'http://localhost:3102'
export const CREDENTIALS = { id: 'test-client', secret: 'test-secret' }

interface Gist {
  owner: string
  description: string
  public: boolean
  files: Record<string, { content: string }>
}

const codes = new Map<string, { challenge: string; redirect: string; expiring: boolean }>()
/** Access and renewal tokens, with the account they belong to. */
const tokens = new Map<string, string>()
const renewals = new Map<string, string>()
const gists = new Map<string, Gist>()
let accounts = 0

async function read(request: IncomingMessage) {
  let text = ''
  for await (const chunk of request) text += String(chunk)
  return text
}

interface Answer {
  status?: number
  body?: unknown
  location?: string
}

function grant(login: string, expiring: boolean): Answer {
  const token = randomUUID()
  tokens.set(token, login)
  if (!expiring) return { body: { access_token: token, scope: 'gist', token_type: 'bearer' } }
  const renewal = randomUUID()
  renewals.set(renewal, login)
  // It ends so soon that the app has to renew it before every use.
  return { body: { access_token: token, refresh_token: renewal, expires_in: 5, scope: 'gist' } }
}

function giveToken(form: URLSearchParams): Answer {
  const wrong = { body: { error: 'bad_verification_code' } }
  if (form.get('client_id') !== CREDENTIALS.id) return wrong
  if (form.get('client_secret') !== CREDENTIALS.secret) return wrong
  if (form.get('grant_type') === 'refresh_token') {
    const renewal = form.get('refresh_token') ?? ''
    const login = renewals.get(renewal)
    renewals.delete(renewal)
    return login ? grant(login, true) : { body: { error: 'bad_refresh_token' } }
  }
  const code = codes.get(form.get('code') ?? '')
  codes.delete(form.get('code') ?? '')
  const challenge = createHash('sha256')
    .update(form.get('code_verifier') ?? '')
    .digest('base64url')
  if (code?.challenge !== challenge || code.redirect !== form.get('redirect_uri')) return wrong
  accounts += 1
  return grant(`guardian-${accounts}`, code.expiring)
}

function authorize(query: URLSearchParams, userAgent: string): Answer {
  const redirect = query.get('redirect_uri') ?? ''
  const back = new URL(redirect)
  back.searchParams.set('state', query.get('state') ?? '')
  if (query.get('scope') !== 'gist' || query.get('code_challenge_method') !== 'S256')
    back.searchParams.set('error', 'invalid_request')
  else {
    const code = randomUUID()
    const challenge = query.get('code_challenge') ?? ''
    // GitHub has both kinds of tokens. The tests on a phone get the ones that expire.
    codes.set(code, { challenge, redirect, expiring: userAgent.includes('Mobile') })
    back.searchParams.set('code', code)
  }
  return { status: 302, location: back.href }
}

const describe = (id: string, { files, ...gist }: Gist) => ({
  ...gist,
  id,
  html_url: `https://gist.github.com/${gist.owner}/${id}`,
  owner: { login: gist.owner },
  files,
})

function changeGist(method: string, id: string | undefined, login: string, text: string): Answer {
  if (method === 'POST') {
    const created = randomUUID().replaceAll('-', '')
    const gist = { ...(JSON.parse(text) as Omit<Gist, 'owner'>), owner: login }
    gists.set(created, gist)
    return { status: 201, body: describe(created, gist) }
  }
  const gist = gists.get(id ?? '')
  if (!id || gist?.owner !== login) return { status: 404, body: { message: 'Not Found' } }
  if (method === 'DELETE') {
    gists.delete(id)
    return { status: 204 }
  }
  Object.assign(gist, JSON.parse(text))
  return { body: describe(id, gist) }
}

async function answer(request: IncomingMessage): Promise<Answer> {
  const { method = 'GET', headers } = request
  const { pathname, searchParams } = new URL(request.url ?? '/', FAKE_GITHUB)
  const text = await read(request)
  if (pathname === '/login/oauth/authorize')
    return authorize(searchParams, headers['user-agent'] ?? '')
  if (pathname === '/login/oauth/access_token') return giveToken(new URLSearchParams(text))

  // For the tests only: look into a Gist, delete it, or end all sign-ins of an account.
  const [, area, name] = pathname.split('/')
  if (area === 'test-gist' && name) {
    if (method === 'DELETE') gists.delete(name)
    return gists.has(name) ? { body: gists.get(name) } : { status: 404 }
  }
  if (area === 'test-account') {
    for (const known of [tokens, renewals])
      for (const [token, login] of known) if (login === name) known.delete(token)
    return {}
  }

  if (area === 'applications') {
    const { access_token } = JSON.parse(text) as { access_token: string }
    tokens.delete(access_token)
    return { status: 204 }
  }
  const login = tokens.get(headers.authorization?.replace('Bearer ', '') ?? '')
  if (!login) return { status: 401, body: { message: 'Bad credentials' } }
  if (pathname === '/user') return { body: { login } }
  if (area === 'gists') return changeGist(method, name, login, text)
  return { status: 404 }
}

if (import.meta.main)
  createServer((request, response) => {
    void answer(request).then(({ status = 200, body, location }) => {
      response.writeHead(status, {
        'Content-Type': 'application/json',
        ...(location && { Location: location }),
      })
      response.end(body === undefined ? undefined : JSON.stringify(body))
    })
  }).listen(new URL(FAKE_GITHUB).port)
