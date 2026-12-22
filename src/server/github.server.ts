import { createHash, randomBytes } from 'node:crypto'

import { deleteCookie, getRequestUrl } from '@tanstack/react-start/server'
import * as z from 'zod'

import { readSecretCookie, writeSecretCookie } from './cookies.server.ts'

const MINUTE = 60
const DAY = 24 * 60 * MINUTE
const ACCOUNT_COOKIE = 'github-account'
const SIGN_IN_COOKIE = 'github-sign-in'

const accountSchema = z.object({
  login: z.string(),
  token: z.string(),
  /** Only for tokens that expire. */
  renewal: z.object({ token: z.string(), expiresAt: z.number() }).optional(),
})
type Account = z.infer<typeof accountSchema>

const signInSchema = z.object({ state: z.string(), verifier: z.string(), returnTo: z.string() })

/** Undefined until the server has the credentials of a GitHub app. Publishing is hidden then. */
export function githubConfig() {
  const { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, SESSION_SECRET, GITHUB_URL, GITHUB_API_URL } =
    process.env
  if (!GITHUB_CLIENT_ID || !GITHUB_CLIENT_SECRET || !SESSION_SECRET) return undefined
  return {
    clientId: GITHUB_CLIENT_ID,
    clientSecret: GITHUB_CLIENT_SECRET,
    sessionSecret: SESSION_SECRET,
    site: GITHUB_URL || 'https://github.com',
    api: GITHUB_API_URL || 'https://api.github.com',
  }
}
type Config = NonNullable<ReturnType<typeof githubConfig>>

const redirect = (location: string | URL) =>
  new Response(null, { status: 302, headers: { Location: String(location) } })

const random = () => randomBytes(32).toString('base64url')

/** The full address of a path on this site. Anything else leads to the overview. */
function addressHere(path: string | null) {
  const { origin } = getRequestUrl()
  const overview = new URL('/lists', origin)
  const url = path === null ? overview : URL.parse(path, origin)
  return url?.origin === origin ? url : overview
}

const callbackUrl = () => new URL('/auth/github/callback', getRequestUrl().origin).href

/** Sends the user to GitHub, which leads back to `finishSignIn`. */
export function startSignIn(returnTo: string | null): Response {
  const config = githubConfig()
  if (!config) return new Response('Not found', { status: 404 })
  const signIn = { state: random(), verifier: random(), returnTo: addressHere(returnTo).href }
  writeSecretCookie(config.sessionSecret, SIGN_IN_COOKIE, signIn, 10 * MINUTE)
  const url = new URL('/login/oauth/authorize', config.site)
  url.search = String(
    new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: callbackUrl(),
      scope: 'gist',
      state: signIn.state,
      code_challenge: createHash('sha256').update(signIn.verifier).digest('base64url'),
      code_challenge_method: 'S256',
    }),
  )
  return redirect(url)
}

/** The page opens the export window again when its address ends with one of these. */
const DONE = '#link'
const FAILED = '#link-failed'

export async function finishSignIn(answer: URLSearchParams): Promise<Response> {
  const config = githubConfig()
  if (!config) return new Response('Not found', { status: 404 })
  const signIn = readSecretCookie(config.sessionSecret, SIGN_IN_COOKIE, signInSchema)
  deleteCookie(SIGN_IN_COOKIE, { path: '/' })
  const back = addressHere(signIn?.returnTo ?? null)
  back.hash = FAILED
  if (!signIn || answer.get('state') !== signIn.state) return redirect(back)

  const code = answer.get('code')
  // Without a code the user changed their mind, which is not an error.
  const done = code
    ? await signInWith(config, code, signIn.verifier)
    : answer.get('error') === 'access_denied'
  if (done) back.hash = DONE
  return redirect(back)
}

async function signInWith(config: Config, code: string, verifier: string): Promise<boolean> {
  const grant = await requestToken(config, {
    code,
    code_verifier: verifier,
    redirect_uri: callbackUrl(),
  })
  if (!grant) return false
  try {
    const response = await callGithub(config, grant.token, 'GET', '/user')
    const { login } = z.object({ login: z.string() }).parse(await response.json())
    remember(config, { login, ...grant })
    return true
  } catch (error) {
    console.error('GitHub did not say who signed in', error)
    return false
  }
}

const tokenSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  expires_in: z.number().optional(),
})

async function requestToken(
  { site, clientId, clientSecret }: Config,
  grant: Record<string, string>,
): Promise<Omit<Account, 'login'> | undefined> {
  try {
    const response = await fetch(new URL('/login/oauth/access_token', site), {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...grant }),
      signal: AbortSignal.timeout(15_000),
    })
    // GitHub reports a wrong code with status 200.
    const answer = tokenSchema.safeParse(await response.json())
    if (!answer.success) return undefined
    const { access_token: token, refresh_token, expires_in } = answer.data
    return {
      token,
      ...(refresh_token &&
        expires_in && {
          renewal: { token: refresh_token, expiresAt: Date.now() + expires_in * 1000 },
        }),
    }
  } catch (error) {
    console.error('GitHub gave no token', error)
    return undefined
  }
}

const remember = (config: Config, account: Account) =>
  writeSecretCookie(config.sessionSecret, ACCOUNT_COOKIE, account, 180 * DAY)

export const forgetAccount = () => deleteCookie(ACCOUNT_COOKIE, { path: '/' })

export const currentAccount = (config: Config) =>
  readSecretCookie(config.sessionSecret, ACCOUNT_COOKIE, accountSchema)

/** The signed-in account with a token that works for at least another minute. */
export async function usableAccount(config: Config): Promise<Account | undefined> {
  const account = currentAccount(config)
  if (!account?.renewal || account.renewal.expiresAt > Date.now() + MINUTE * 1000) return account
  const grant = await requestToken(config, {
    grant_type: 'refresh_token',
    refresh_token: account.renewal.token,
  })
  if (!grant) return undefined
  const renewed = { login: account.login, ...grant }
  remember(config, renewed)
  return renewed
}

export const callGithub = (
  { api }: Config,
  token: string,
  method: string,
  path: string,
  body?: unknown,
) =>
  fetch(new URL(path, api), {
    method,
    headers: { ...API_HEADERS, Authorization: `Bearer ${token}` },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(30_000),
  })

const API_HEADERS = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'dim-wishlist-editor',
  'X-GitHub-Api-Version': '2026-03-10',
}

/** Makes the token useless, also for anyone who might have copied it. */
export async function revokeToken({ api, clientId, clientSecret }: Config, token: string) {
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
  await fetch(new URL(`/applications/${clientId}/token`, api), {
    method: 'DELETE',
    headers: { ...API_HEADERS, Authorization: `Basic ${credentials}` },
    body: JSON.stringify({ access_token: token }),
    signal: AbortSignal.timeout(10_000),
  })
}
