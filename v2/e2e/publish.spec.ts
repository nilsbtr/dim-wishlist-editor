import { expect, type Page, test } from '@playwright/test'

import { FAKE_GITHUB } from './fake-github.ts'

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
})

interface FakeGist {
  description: string
  public: boolean
  files: Record<string, { content: string }>
}

const dialog = (page: Page) => page.getByRole('dialog')
const button = (page: Page, name: string) => dialog(page).getByRole('button', { name, exact: true })
const link = (page: Page) => dialog(page).getByRole('textbox', { name: 'Link for DIM' })
const idOf = (url: string) => /\/([0-9a-f]+)\/raw\//.exec(url)![1]!

/** What the stand-in for GitHub stores for a link. */
async function publishedAt(page: Page, url: string) {
  const response = await page.request.get(`${FAKE_GITHUB}/test-gist/${idOf(url)}`)
  return response.ok() ? ((await response.json()) as FakeGist) : undefined
}

/** Starts a wishlist with one roll and opens the window for exports. */
async function openExport(page: Page) {
  await page.goto('/lists')
  await page.getByRole('button', { name: 'New wishlist' }).first().click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Raid drops')
  await page.getByRole('button', { name: 'Create wishlist' }).click()
  await page.getByRole('searchbox').fill('Fatebringer (Timelost)')
  await page.getByRole('link', { name: 'Fatebringer (Timelost)' }).first().click()
  await pickPerk(page)
  await page.getByRole('button', { name: /^Export/ }).click()
}

const pickPerk = (page: Page, index = 0) =>
  page
    .getByRole('group', { name: 'Trait 1' })
    .getByRole('button', { pressed: false })
    .nth(index)
    .click()

async function signIn(page: Page) {
  await page.getByRole('button', { name: 'Link for DIM' }).click()
  await dialog(page).getByRole('link', { name: 'Sign in with GitHub' }).click()
  await expect(dialog(page).getByText('Signed in as guardian-')).toBeVisible()
}

async function publishFirst(page: Page) {
  await openExport(page)
  await signIn(page)
  await button(page, 'Create link').click()
  await expect(dialog(page).getByText('Up to date.')).toBeVisible()
  return link(page).inputValue()
}

/** Any change makes the published version outdated. */
async function changeOptions(page: Page) {
  await dialog(page).getByText('Options', { exact: true }).click()
  await dialog(page).getByRole('checkbox', { name: 'Include duplicate weapons' }).uncheck()
}

test('a published wishlist keeps its link when it changes', async ({ page }) => {
  const url = await publishFirst(page)
  expect(url).toMatch(
    /^https:\/\/gist\.githubusercontent\.com\/guardian-\d+\/[0-9a-f]+\/raw\/dim-wishlist\.txt$/,
  )
  const first = await publishedAt(page, url)
  expect(first).toMatchObject({ public: false })
  expect(first?.description).toContain('Raid drops')
  expect(first?.files['dim-wishlist.txt']?.content).toMatch(/^title:Raid drops\n[^]*dimwishlist:/)
  expect(first?.files['wishlist-backup.json']?.content).toContain('"version": 3')
  await expect(button(page, 'Publish changes')).toBeDisabled()

  // Signing in left a mark in the address, which goes away with the window.
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(page).not.toHaveURL(/#/)
  await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeVisible()

  await pickPerk(page, 1)
  await page.getByRole('button', { name: 'Export, the link for DIM is out of date' }).click()
  await expect(dialog(page).getByText('Your last changes are not published yet.')).toBeVisible()
  await button(page, 'Publish changes').click()
  await expect(dialog(page).getByText('Up to date.')).toBeVisible()
  await expect(link(page)).toHaveValue(url)
  const second = await publishedAt(page, url)
  expect(second?.files['dim-wishlist.txt']).not.toEqual(first?.files['dim-wishlist.txt'])

  await page.reload()
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await expect(link(page)).toHaveValue(url)
  await expect(dialog(page).getByText('Up to date.')).toBeVisible()
})

test('a link can be removed, and replaced after it was deleted on GitHub', async ({ page }) => {
  const first = await publishFirst(page)
  await button(page, 'Remove link').click()
  await dialog(page).getByText('Remove the link?').waitFor()
  await button(page, 'Cancel').click()
  expect(await publishedAt(page, first)).toBeDefined()
  await button(page, 'Remove link').click()
  await button(page, 'Remove link').click()
  await expect(button(page, 'Create link')).toBeVisible()
  expect(await publishedAt(page, first)).toBeUndefined()

  await button(page, 'Create link').click()
  const second = await link(page).inputValue()
  expect(second).not.toBe(first)
  await page.request.delete(`${FAKE_GITHUB}/test-gist/${idOf(second)}`)
  await changeOptions(page)
  await button(page, 'Publish changes').click()
  await expect(dialog(page).getByRole('alert')).toContainText('was deleted on GitHub')
  await button(page, 'Create a new link').click()
  await expect(link(page)).not.toHaveValue(second)
  expect(await publishedAt(page, await link(page).inputValue())).toBeDefined()
})

test('signing out and losing access both lead back to signing in', async ({ page }) => {
  const url = await publishFirst(page)
  const login = /com\/(guardian-\d+)\//.exec(url)![1]!
  await page.request.delete(`${FAKE_GITHUB}/test-account/${login}`)
  await changeOptions(page)
  await button(page, 'Publish changes').click()
  await expect(dialog(page).getByRole('alert')).toContainText('GitHub signed you out')
  await expect(link(page)).toHaveValue(url)

  // The stand-in for GitHub gives every sign-in a new account, which must not touch the old link.
  await signIn(page)
  await expect(dialog(page).getByRole('alert')).toContainText('belongs to another GitHub account')
  await expect(button(page, 'Remove link')).toHaveCount(0)
  await button(page, 'Create a new link').click()
  await expect(link(page)).not.toHaveValue(url)
  await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  expect(await publishedAt(page, url)).toBeDefined()

  await button(page, 'Sign out').click()
  await expect(dialog(page).getByRole('link', { name: 'Sign in with GitHub' })).toBeVisible()
  await page.reload()
  await expect(dialog(page).getByRole('link', { name: 'Sign in with GitHub' })).toBeVisible()
  expect((await page.context().cookies()).map(({ name }) => name)).not.toContain('github-account')
})

test('a sign-in that somebody else started is refused', async ({ page }) => {
  await page.goto('/auth/github/callback?code=stolen&state=guessed')
  await expect(page).toHaveURL('/lists#link-failed')
  await expect(page.getByRole('alert')).toContainText('Signing in did not work')
  expect(await page.context().cookies()).toEqual([])

  // The way back never leaves this site.
  for (const target of ['https://example.com/', '//example.com/', '/lists/..//example.com/']) {
    const start = await page.request.get('/auth/github', {
      params: { returnTo: target },
      maxRedirects: 0,
    })
    const callback = new URL(start.headers().location!)
    expect(callback.origin).toBe(FAKE_GITHUB)
    const refused = await page.request.get('/auth/github/callback', {
      params: { error: 'access_denied', state: callback.searchParams.get('state')! },
      maxRedirects: 0,
    })
    expect(new URL(refused.headers().location!).host).toBe('localhost:3101')
  }
})

test('the token stays on the server', async ({ page }) => {
  await publishFirst(page)
  const cookie = (await page.context().cookies()).find(({ name }) => name === 'github-account')
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' })
  expect(Buffer.from(cookie!.value, 'base64url').toString('utf8')).not.toContain('guardian')
  expect(await page.evaluate(() => document.cookie)).toBe('')
})

test('a published link can be imported with everything', async ({ page }) => {
  const published = await publishFirst(page)
  const gist = await publishedAt(page, published)
  await page.route('https://gist.githubusercontent.com/**', (route) => {
    const file = route.request().url().split('/raw/')[1] ?? ''
    const content = gist?.files[file]?.content
    return content ? route.fulfill({ body: content }) : route.fulfill({ status: 404 })
  })
  await page.goto('/lists')
  await expect(page.getByRole('article')).toContainText('Linked')
  await page.getByRole('button', { name: 'Import' }).first().click()
  await page
    .getByRole('textbox', { name: 'Or paste a link' })
    .fill(published.replace('gist.githubusercontent', 'gist.github').replace(/\/raw\/.*/, ''))
  await page.getByRole('button', { name: 'Load' }).click()
  await expect(page.getByText('1 roll on 1 weapon')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Raid drops')
})
