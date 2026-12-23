import { type Browser, expect, type Page, test } from '@playwright/test'

import {
  exportList,
  hideRolls,
  openWeapon,
  perk,
  pick,
  rolls,
  showRolls,
  stored,
  weaponLink,
} from './steps.ts'

const SERVER = 'http://localhost:3103'

// The address of the server is built into the app, so there are two kinds of it to test.
let canShare = false
test.beforeAll(async ({ request }) => {
  const response = await request.get('/')
  canShare = (response.headers()['content-security-policy'] ?? '').includes('ws://localhost:3103')
})

const failOnError = (page: Page) =>
  page.on('pageerror', (error) => {
    throw error
  })
test.beforeEach(({ page }) => {
  failOnError(page)
})

test.describe('with a server', () => {
  test.beforeEach(() => test.skip(!canShare, 'built without the address of a server'))

  test('two people work on the same weapon', async ({ page, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    const link = await share(page)
    await expect(status(page)).toContainText('Everything is up to date.')
    await page.keyboard.press('Escape')

    // What somebody else gets to see before anything is added.
    const other = await visit(browser, link)
    await expect(other.getByRole('heading', { name: 'My wishlist' })).toBeVisible()
    await expect(other.getByRole('main')).toContainText('1 roll on 1 weapon.')
    await other.getByRole('button', { name: 'Open wishlist' }).click()
    await expect(other).toHaveURL(/\/lists\/[\w-]+\?mine=true$/)
    await expect(shareButton(page)).toHaveAccessibleName('Shared, 2 people. Somebody is here too.')
    await expect(shareButton(other)).toHaveAccessibleName('Shared, 2 people. Somebody is here too.')

    await weaponLink(other, 'Fatebringer').click()
    await isPicked(other, 'Trait 1', 'Osmosis')
    await pick(page, 'Trait 2', 'Firefly')
    await isPicked(other, 'Trait 2', 'Firefly')
    await pick(other, 'Barrel', 'Smallbore')
    await isPicked(page, 'Barrel', 'Smallbore')

    // Everybody takes back only what they did themselves.
    await undo(page).click()
    await isPicked(other, 'Trait 2', 'Firefly', false)
    await isPicked(page, 'Barrel', 'Smallbore')
    await undo(other).click()
    await isPicked(page, 'Barrel', 'Smallbore', false)
    await isPicked(page, 'Trait 1', 'Osmosis')
    await expect(undo(other)).toBeDisabled()

    // Texts and rolls arrive as well.
    await other.getByRole('button', { name: 'More' }).click()
    await other.getByRole('menuitem', { name: 'Edit details' }).click()
    await other.getByRole('textbox', { name: 'Name' }).fill('Our wishlist')
    await other.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('link', { name: 'Our wishlist' })).toBeVisible()
    await showRolls(page)
    await page.getByRole('button', { name: 'Add roll' }).click()
    await pick(page, 'Trait 1', 'Explosive Payload')
    await showRolls(other)
    await expect(rolls(other)).toHaveCount(2)

    // The link leads those who have the wishlist right to it.
    const address = other.url()
    await other.goto(link)
    await expect(other).toHaveURL(new RegExp(new URL(address).pathname.split('/')[2]!))
    await other.goto('/lists')
    await expect(other.getByRole('article').getByText('Shared', { exact: true })).toBeVisible()
    await expect(shareButton(page)).toHaveAccessibleName('Shared. Only you are here.')
  })

  test('changes without a connection arrive later', async ({ page, context, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    const other = await join(browser, await share(page))
    await page.keyboard.press('Escape')
    await weaponLink(other, 'Fatebringer').click()

    await context.setOffline(true)
    await expect(shareButton(page)).toHaveAccessibleName(/The server cannot be reached/)
    await pick(page, 'Trait 2', 'Firefly')
    await pick(other, 'Barrel', 'Smallbore')
    await isPicked(other, 'Trait 2', 'Firefly', false)
    await isPicked(page, 'Barrel', 'Smallbore', false)
    await context.setOffline(false)
    await isPicked(page, 'Barrel', 'Smallbore')
    await isPicked(other, 'Trait 2', 'Firefly')
    await expect(shareButton(page)).toHaveAccessibleName('Shared, 2 people. Somebody is here too.')

    // What was not sent before the page was closed is sent by the next one.
    await context.setOffline(true)
    await pick(page, 'Magazine', 'Tactical Mag')
    await expect.poll(() => waiting(page)).toBe(1)
    const address = page.url()
    await page.close()
    await context.setOffline(false)
    await isPicked(other, 'Magazine', 'Tactical Mag', false)
    const next = await context.newPage()
    await next.goto(address)
    await isPicked(other, 'Magazine', 'Tactical Mag')
    await expect.poll(() => waiting(next)).toBe(0)
  })

  test('the tabs of a browser share one connection', async ({ page, context, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    const link = await share(page)
    await page.keyboard.press('Escape')
    const tab = await context.newPage()
    await tab.goto(page.url())
    await expect(shareButton(tab)).toHaveAccessibleName('Shared. Only you are here.')
    const other = await join(browser, link)
    await expect(shareButton(tab)).toHaveAccessibleName('Shared, 2 people. Somebody is here too.')
    await weaponLink(other, 'Fatebringer').click()

    // The first tab talks to the server, also for the second one.
    await pick(tab, 'Trait 2', 'Firefly')
    await isPicked(other, 'Trait 2', 'Firefly')
    await isPicked(page, 'Trait 2', 'Firefly')
    // Once it is closed, the other one goes on.
    await page.close()
    await pick(other, 'Barrel', 'Smallbore')
    await isPicked(tab, 'Barrel', 'Smallbore')
    await pick(tab, 'Trait 1', 'Explosive Payload')
    await isPicked(other, 'Trait 1', 'Explosive Payload')
    await expect(shareButton(other)).toHaveAccessibleName('Shared, 2 people. Somebody is here too.')
  })

  test('with the view link nothing can be changed', async ({ page, browser }, { project }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    await showRolls(page)
    await page.getByRole('textbox', { name: 'Notes' }).filter({ visible: true }).fill('Keep it')
    await page.getByRole('button', { name: 'PvE' }).filter({ visible: true }).click()
    if (project.name === 'phone') await page.keyboard.press('Escape')
    const link = await share(page)
    const viewLink = await viewField(page).inputValue()
    await page.keyboard.press('Escape')

    const other = await visit(browser, viewLink)
    await expect(other.getByRole('main')).toContainText('but you cannot change it')
    await other.getByRole('button', { name: 'Open wishlist' }).click()
    await expect(other.getByRole('table')).toContainText('Fatebringer')
    await expect(undo(other)).toHaveCount(0)
    await other.getByRole('button', { name: 'More', exact: true }).click()
    await expect(other.getByRole('menuitem', { name: 'Duplicate wishlist' })).toBeVisible()
    await expect(other.getByRole('menuitem', { name: 'Edit details' })).toHaveCount(0)
    await other.getByRole('menuitem', { name: 'Share' }).click()
    await expect(viewField(other)).toHaveValue(viewLink)
    await expect(field(other)).toHaveCount(0)
    await expect(other.getByRole('button', { name: 'Stop sharing' })).toHaveCount(0)
    await other.getByRole('button', { name: 'Done' }).click()

    // Neither a click nor a key changes anything on the page of a weapon.
    await weaponLink(other, 'Fatebringer').click()
    await isPicked(other, 'Trait 1', 'Osmosis')
    const before = await rollsIn(other)
    await expect(perk(other, 'Trait 2', 'Firefly')).toHaveAttribute('aria-disabled', 'true')
    if (project.name === 'desktop') await perk(other, 'Trait 2', 'Firefly').click({ force: true })
    else {
      const sheet = other.getByRole('dialog', { name: 'About this perk' })
      // A forced tap does not wait until the page has faded in.
      await expect(async () => {
        await perk(other, 'Trait 2', 'Firefly').tap({ force: true })
        await expect(sheet).toBeVisible({ timeout: 500 })
      }).toPass()
      await expect(other.getByRole('button', { name: 'Add to roll' })).toHaveCount(0)
      await other.getByRole('button', { name: 'Close' }).click()
      await expect(other.getByRole('dialog')).toHaveCount(0)
    }
    await showRolls(other)
    await expect(rolls(other)).toHaveCount(1)
    await expect(rolls(other)).toContainText('Keep it')
    await expect(rolls(other)).toContainText('PvE')
    await expect(other.getByText('View only').filter({ visible: true })).toBeVisible()
    await expect(rolls(other).getByRole('textbox')).toHaveCount(0)
    for (const name of [/^Add roll/, /^Actions for roll/, /^Move roll/, 'Good', 'Trash', 'PvE'])
      await expect(other.getByRole('button', { name })).toHaveCount(0)
    await hideRolls(other)
    for (const key of ['n', 'd', 'g', 'x', 'e', 'Backspace', 'ControlOrMeta+z'])
      await other.keyboard.press(key)
    await perk(other, 'Trait 2', 'Firefly').press('Space')
    await expect(other.getByRole('dialog')).toHaveCount(0)
    await isPicked(other, 'Trait 2', 'Firefly', false)

    // It only follows what the others do.
    await pick(page, 'Trait 2', 'Firefly')
    await isPicked(other, 'Trait 2', 'Firefly')
    await undo(page).click()
    await isPicked(other, 'Trait 2', 'Firefly', false)
    await expect.poll(() => rollsIn(other)).toEqual(before)
    expect(await waiting(other)).toBe(0)

    // The other link turns the same wishlist into one that can be changed.
    await other.goto(link)
    await expect(other).toHaveURL(/\/lists\//)
    await weaponLink(other, 'Fatebringer').click()
    await pick(other, 'Trait 2', 'Firefly')
    await isPicked(page, 'Trait 2', 'Firefly')
    await other.goto('/lists')
    await expect(other.getByRole('article')).toHaveCount(1)
  })

  test('the example only goes into wishlists that can be changed', async ({ page, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    await share(page)
    const other = await visit(browser, await viewField(page).inputValue())
    await other.getByRole('button', { name: 'Open wishlist' }).click()
    await expect(other.getByRole('table')).toContainText('Fatebringer')
    await other.goto('/lists')
    await expect(other.getByRole('article')).toContainText('View only')
    await other.getByRole('button', { name: 'Actions for My wishlist' }).click()
    await expect(other.getByRole('menuitem', { name: 'Duplicate' })).toBeVisible()
    await expect(other.getByRole('menuitem', { name: 'Edit details' })).toHaveCount(0)
    await other.goto('/')
    await other.getByRole('button', { name: 'Keep this roll' }).click()
    await expect(other.getByRole('heading', { level: 1 })).toContainText('Fatebringer')
    await showRolls(other)
    await expect(other.getByRole('button', { name: /^Add roll/ })).toBeVisible()
    await other.goto('/lists')
    await expect(other.getByRole('article')).toHaveCount(2)
  })

  test('people see who else is here, and on which weapon', async ({ page, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    const link = await share(page)
    await page.getByRole('textbox', { name: 'Your name' }).fill('Alex')
    const other = await join(browser, link)
    await expect(shareButton(other)).toHaveAccessibleName('Shared, 2 people. Alex is here too.')
    await expect(page.getByRole('dialog').getByRole('listitem')).toHaveText([
      'You',
      'SomebodyAll weapons',
    ])
    await page.keyboard.press('Escape')

    const tag = (tab: Page, text: string) => tab.getByRole('status').getByText(text)
    await weaponLink(other, 'Fatebringer').click()
    await expect(tag(page, 'Somebody is here too')).toBeVisible()
    await expect(tag(other, 'Alex is here too')).toBeVisible()
    await shareButton(other).click()
    const row = other.getByRole('dialog').getByRole('listitem').filter({ hasText: 'Alex' })
    await expect(row.getByRole('link', { name: 'Fatebringer' })).toBeVisible()
    await other.getByRole('textbox', { name: 'Your name' }).fill('Kim')
    await expect(tag(page, 'Kim is here too')).toBeVisible()
    // It is still known the next time.
    await other.reload()
    await expect(tag(page, 'Kim is here too')).toBeVisible()
    await other.goto('/lists')
    await expect(tag(page, 'Kim is here too')).toHaveCount(0)
  })

  test('a new link locks out those with the old one', async ({ page, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    const link = await share(page)
    const other = await join(browser, link)
    // Only whoever shared the wishlist can change that.
    await shareButton(other).click()
    await expect(field(other)).toHaveValue(link)
    await expect(other.getByRole('button', { name: 'Stop sharing' })).toHaveCount(0)
    await other.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Replace links' }).click()
    await expect(page.getByRole('dialog')).toContainText('Both old links stop working.')
    await page.getByRole('button', { name: 'Replace links' }).click()
    await expect(field(page)).not.toHaveValue(link)
    const next = await field(page).inputValue()
    await expect(other.getByText('Sharing has ended.')).toBeVisible()
    await expect(shareButton(other)).toHaveCount(0)
    await expect(other.getByRole('table')).toContainText('Fatebringer')

    await other.goto(link)
    await expect(other.getByRole('heading', { name: 'This link no longer works' })).toBeVisible()
    await other.goto(next)
    await expect(other.getByRole('button', { name: 'Open wishlist' })).toBeVisible()
  })

  test('sharing can end', async ({ page, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    const link = await share(page)
    const other = await join(browser, link)
    await page.getByRole('button', { name: 'Stop sharing' }).click()
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(field(page)).toHaveValue(link)
    await page.getByRole('button', { name: 'Stop sharing' }).click()
    await page.getByRole('button', { name: 'Stop sharing' }).click()
    await expect(page.getByRole('button', { name: 'Create links' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(shareButton(page)).toHaveCount(0)
    await expect(shareButton(other)).toHaveCount(0)

    // Both go on with a copy of their own.
    await pick(page, 'Trait 2', 'Firefly')
    await weaponLink(other, 'Fatebringer').click()
    await isPicked(other, 'Trait 1', 'Osmosis')
    await isPicked(other, 'Trait 2', 'Firefly', false)
    await other.goto(link)
    await expect(other.getByRole('heading', { name: 'This link no longer works' })).toBeVisible()
  })

  test('a deleted wishlist comes back with its sharing', async ({ page, context, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    const link = await share(page)
    await page.keyboard.press('Escape')
    const tab = await context.newPage()
    failOnError(tab)
    await tab.goto(page.url())
    await expect(shareButton(tab)).toHaveAccessibleName(/here\.$/)
    const other = await join(browser, link)
    await weaponLink(other, 'Fatebringer').click()

    await page.goto('/lists')
    await page.getByRole('button', { name: 'Actions for My wishlist' }).click()
    await page.getByRole('menuitem', { name: 'Delete', exact: true }).click()
    await page.getByRole('button', { name: 'Delete wishlist' }).click()
    await expect(page.getByRole('article')).toHaveCount(0)
    // The other tab still shows it. An edit there brings it back, but only for this browser.
    await expect(shareButton(tab)).toHaveCount(0)
    await pick(other, 'Barrel', 'Smallbore')
    await pick(tab, 'Trait 2', 'Firefly')
    await expect(page.getByRole('article')).toContainText('1 roll on 1 weapon')
    await isPicked(tab, 'Barrel', 'Smallbore', false)
    await isPicked(other, 'Trait 2', 'Firefly', false)

    // With the sharing, everybody gets what they have missed.
    await page.locator('[data-toast]').getByRole('button', { name: 'Undo' }).click()
    await isPicked(other, 'Trait 2', 'Firefly')
    await isPicked(tab, 'Barrel', 'Smallbore')
    await isPicked(tab, 'Trait 2', 'Firefly')
    await expect(shareButton(tab)).toHaveAccessibleName(/2 people/)
    await expect.poll(() => waiting(tab)).toBe(0)
  })

  test('a copy of a wishlist with the view link stays one', async ({ page, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    await share(page)
    const other = await visit(browser, await viewField(page).inputValue())
    await page.keyboard.press('Escape')
    await other.getByRole('button', { name: 'Open wishlist' }).click()
    await weaponLink(other, 'Fatebringer').click()
    await expect(shareButton(other)).toHaveAccessibleName(/2 people/)
    const tab = await other.context().newPage()
    failOnError(tab)
    await tab.goto('/lists')
    const remove = async () => {
      await tab.getByRole('button', { name: 'Actions for My wishlist' }).click()
      await tab.getByRole('menuitem', { name: 'Delete', exact: true }).click()
      await tab.getByRole('button', { name: 'Delete wishlist' }).click()
      await expect(tab.getByRole('article')).toHaveCount(0)
      await expect(shareButton(other)).toHaveCount(0)
    }
    const restore = tab.locator('[data-toast]').getByRole('button', { name: 'Undo' })

    // Without a change in between, it is the shared one again.
    await remove()
    await restore.click()
    await expect(shareButton(other)).toHaveAccessibleName(/2 people/)
    await expect(perk(other, 'Trait 2', 'Firefly')).toHaveAttribute('aria-disabled', 'true')

    // Nobody else may get the changes, so what was changed has to stay a copy.
    await remove()
    await pick(other, 'Trait 2', 'Firefly')
    await expect(tab.getByRole('article')).toContainText('1 roll on 1 weapon')
    await restore.click()
    await expect(tab.locator('[data-toast]')).toHaveCount(0)
    await other.reload()
    await isPicked(other, 'Trait 2', 'Firefly')
    await expect(shareButton(other)).toHaveCount(0)
    expect(await waiting(other)).toBe(0)
    await isPicked(page, 'Trait 2', 'Firefly', false)
  })

  test('a wishlist is shared from the list of all of them', async ({ page, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    await expect.poll(async () => JSON.stringify(await stored(page))).toContain('perks')
    await page.goto('/lists')
    await page.getByRole('button', { name: 'Actions for My wishlist' }).click()
    await page.getByRole('menuitem', { name: 'Share' }).click()
    await page.getByRole('button', { name: 'Create links' }).click()
    await expect(status(page)).toContainText('Everything is up to date.')
    const link = await field(page).inputValue()
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(page.getByRole('article').getByText('Shared', { exact: true })).toBeVisible()
    const other = await join(browser, link)
    await expect(other.getByRole('table')).toContainText('Fatebringer')

    // Deleting it only concerns this browser.
    await page.getByRole('button', { name: 'Actions for My wishlist' }).click()
    await page.getByRole('menuitem', { name: 'Delete', exact: true }).click()
    await expect(page.getByRole('alertdialog')).toContainText('The others keep it')
    await page.getByRole('button', { name: 'Delete wishlist' }).click()
    await expect(page.getByRole('article')).toHaveCount(0)
    await page.goto(link)
    await expect(page.getByRole('button', { name: 'Open wishlist' })).toBeVisible()
  })

  test('a wishlist that is too large stays here', async ({ page }) => {
    await page.goto('/lists')
    await page.getByRole('button', { name: 'Import' }).first().click()
    const notes = 'long '.repeat(2500)
    await page.locator('input[type=file]').setInputFiles({
      name: 'long.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        `title:Long notes\ndimwishlist:item=4184168210&perks=9999999#notes:${notes}\n`,
      ),
    })
    await page.getByRole('button', { name: 'Add wishlist' }).click()
    await page.getByRole('button', { name: 'More', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Share' }).click()
    await page.getByRole('button', { name: 'Create links' }).click()
    await expect(page.getByRole('dialog')).toContainText('too large to share')
    await expect(field(page)).toHaveCount(0)
  })

  test('says why changes do not arrive', async ({ page, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    const link = await share(page)
    let reason = 'too-large'
    const other = await visit(browser, link)
    await other.routeWebSocket(/\/lists\//, (route) => {
      const server = route.connectToServer()
      route.onMessage((message) => {
        if (String(message).includes('"change"'))
          route.send(JSON.stringify({ type: 'refused', reason, protocol: 1 }))
        else server.send(message)
      })
    })
    await other.getByRole('button', { name: 'Open wishlist' }).click()
    await expect(shareButton(other)).toHaveAccessibleName('Shared, 2 people. Somebody is here too.')
    await other.getByRole('searchbox').fill('Fatebringer')
    await weaponLink(other, 'Fatebringer').first().click()
    await pick(other, 'Trait 1', 'Osmosis')
    await expect(shareButton(other)).toHaveAccessibleName(/too large to share/)
    reason = 'paused'
    await pick(other, 'Trait 2', 'Firefly')
    await expect(shareButton(other)).toHaveAccessibleName(/has reached its limit for today/)
    expect(await waiting(other)).toBe(2)
  })

  test('weapons of a newer version are kept', async ({ page, browser }) => {
    await openWeapon(page, 'Fatebringer', 'Fatebringer')
    await pick(page, 'Trait 1', 'Osmosis')
    const other = await visit(browser, await share(page))
    const roll = { id: 'new', verdict: 'good', usage: '', notes: '', perks: { 3: [1] } }
    await other.routeWebSocket(/\/lists\//, (route) => {
      const server = route.connectToServer()
      server.onMessage((message) => {
        route.send(message)
        if (String(message).includes('"welcome"'))
          route.send(
            JSON.stringify({ type: 'sheets', version: 1, sheets: [{ weapon: 7, rolls: [roll] }] }),
          )
      })
    })
    await other.getByRole('button', { name: 'Open wishlist' }).click()
    await expect(shareButton(other)).toHaveAccessibleName(/Reload the page to see 1 new weapon/)
    await expect(weaponLink(other, 'Fatebringer')).toBeVisible()
    await shareButton(other).click()
    await expect(other.getByRole('button', { name: 'Reload', exact: true })).toBeVisible()
    await other.keyboard.press('Escape')
    // It is in the file for DIM, although nobody here knows its name.
    expect(await exportList(other)).toContain('item=7&perks=1')
    await other.goto('/lists')
    await expect(other.getByRole('article')).toContainText('2 rolls on 2 weapons')
  })

  test('links and sites that the server does not know', async ({ page, request }) => {
    for (const hash of ['', '#abc', `#${'a'.repeat(22)}.${'b'.repeat(43)}`]) {
      await page.goto(`/join${hash}`)
      await expect(page.getByRole('heading', { name: 'This link no longer works' })).toBeVisible()
      await page.goto('/lists')
    }
    await page.route(`${SERVER}/**`, (route) => route.abort())
    await page.goto(`/join#${'a'.repeat(22)}.${'b'.repeat(43)}`)
    await expect(page.getByRole('heading', { name: 'The server cannot be reached' })).toBeVisible()
    await page.unroute(`${SERVER}/**`)
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('heading', { name: 'This link no longer works' })).toBeVisible()

    const room = `${SERVER}/lists/${'a'.repeat(22)}`
    for (const origin of ['https://example.com', undefined]) {
      const answer = await request.post(room, {
        ...(origin && { headers: { origin } }),
        data: '{}',
      })
      expect(answer.status()).toBe(403)
    }
  })
})

test('without a server there is no trace of sharing', async ({ page }) => {
  test.skip(canShare, 'built with the address of a server')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: 'Edit details' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Share' })).toHaveCount(0)
  await page.goto('/lists')
  await page.getByRole('button', { name: 'Actions for My wishlist' }).click()
  await expect(page.getByRole('menuitem', { name: 'Edit details' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Share' })).toHaveCount(0)
  await page.goto('/join')
  await expect(page.getByRole('heading', { name: 'This page does not exist' })).toBeVisible()
})

const field = (page: Page) => page.getByRole('textbox', { name: 'Link to work on it together' })
const viewField = (page: Page) => page.getByRole('textbox', { name: 'Link to only look at it' })
const status = (page: Page) => page.getByRole('dialog').getByRole('status')
const shareButton = (page: Page) => page.getByRole('button', { name: /^Shared[.,]/ })
const undo = (page: Page) => page.getByRole('button', { name: 'Undo' })

const isPicked = (page: Page, column: string, name: string, picked = true) =>
  expect(perk(page, column, name)).toHaveAttribute('aria-pressed', String(picked))

/** All rolls in the browser. */
const rollsIn = async (page: Page) => ((await stored(page)) as { sheets: unknown[] }).sheets

/** Shares the open wishlist. The window stays open. */
async function share(page: Page) {
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Share' }).click()
  await page.getByRole('button', { name: 'Create links' }).click()
  await expect(status(page)).toContainText('Everything is up to date.')
  return field(page).inputValue()
}

/** Somebody else with a browser of their own. */
async function visit(browser: Browser, link: string) {
  const context = await browser.newContext()
  const page = await context.newPage()
  failOnError(page)
  await page.goto(link)
  return page
}

async function join(browser: Browser, link: string) {
  const page = await visit(browser, link)
  await page.getByRole('button', { name: 'Open wishlist' }).click()
  await expect(shareButton(page)).toHaveAccessibleName(/here( too)?\.$/)
  return page
}

/** How many changes the browser still has to send. */
const waiting = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const opening = indexedDB.open('dim-wishlist-editor')
        opening.addEventListener('error', () => reject(opening.error))
        opening.addEventListener('success', () => {
          const counting = opening.result.transaction('outbox').objectStore('outbox').count()
          counting.addEventListener('success', () => {
            opening.result.close()
            resolve(counting.result)
          })
        })
      }),
  )
