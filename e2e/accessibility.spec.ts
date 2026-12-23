import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

/** Checks what is on screen against the WCAG rules that a program can test. */
async function expectAccessible(page: Page, without: string[] = []) {
  // Colors are measured, so nothing may be half faded in.
  await page.evaluate(() =>
    // Some are canceled, for example when their element goes away.
    Promise.allSettled(
      document
        .getAnimations()
        // Those that follow the scroll position never end.
        .filter(({ timeline }) => timeline === document.timeline)
        .map(({ finished }) => finished),
    ),
  )
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .disableRules(without)
    .analyze()
  expect
    .soft(
      violations.flatMap(({ id, nodes }) =>
        nodes.map(({ target, any }) => `${id}: ${target.join(' ')} ${any[0]?.message ?? ''}`),
      ),
    )
    .toEqual([])
}

/** A wishlist with one roll that asks for one of two perks. */
async function openRoll(page: Page) {
  await page.goto('/lists')
  await page.getByRole('button', { name: 'New wishlist' }).first().click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Raid drops')
  await page.getByRole('button', { name: 'Create wishlist' }).click()
  await page.getByRole('searchbox').fill('Fatebringer (Timelost)')
  await page.getByRole('link', { name: 'Fatebringer (Timelost)' }).first().click()
  const traits = page.getByRole('group', { name: 'Trait 1' }).getByRole('button')
  await traits.nth(0).click()
  await traits.nth(1).click()
}

for (const theme of ['dark', 'light'])
  test.describe(`accessible in the ${theme} theme`, () => {
    test.beforeEach(({ page }) =>
      page.addInitScript((value) => localStorage.setItem('theme', value), theme),
    )

    test('the home page', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await expect(page.getByText('Thumbs-up in DIM')).toBeVisible()
      await expectAccessible(page)
    })

    test('a new wishlist', async ({ page }) => {
      await page.goto('/lists')
      await expect(page.getByRole('heading', { name: 'No wishlists yet' })).toBeVisible()
      await expectAccessible(page)
      await page.getByRole('button', { name: 'New wishlist' }).first().click()
      await page.getByRole('textbox', { name: 'Name' }).fill('Raid drops')
      await expectAccessible(page)
      await page.getByRole('button', { name: 'Create wishlist' }).click()
      await expect(page.getByRole('table', { name: 'Weapons' })).toBeVisible()
      await expectAccessible(page)
    })

    test('a weapon and a test drop', async ({ page }) => {
      await openRoll(page)
      await expectAccessible(page)
      const dock = page.getByRole('button', { name: /Rolls and stats$/ })
      if (await dock.isVisible()) {
        await dock.click()
        await expectAccessible(page)
        await page.getByRole('button', { name: 'Stats and test' }).click()
      }
      await page.getByRole('button', { name: 'Masterwork' }).filter({ visible: true }).click()
      const range = page.getByRole('menuitemradio', { name: 'Range' })
      await range.hover()
      // Menus lie above the page, outside of its regions. Their button leads to them.
      await expectAccessible(page, ['region'])
      await range.click()
      await expect(range).toHaveCount(0)
      await expectAccessible(page)
      await page.getByRole('button', { name: 'Test a drop' }).click()
      await expect(page.getByRole('button', { name: 'Drop again' })).toBeVisible()
      await expect(
        page.getByText(/Thumbs-up from roll 1|DIM leaves it unmarked/).filter({ visible: true }),
      ).toBeVisible()
      await expectAccessible(page)
    })

    test('the export', async ({ page }) => {
      await openRoll(page)
      await page.getByRole('button', { name: 'Export' }).click()
      await expect(page.getByRole('dialog', { name: 'Export' })).toBeVisible()
      await page.getByText('Options', { exact: true }).click()
      await expectAccessible(page)
      await page.getByRole('button', { name: 'Link for DIM' }).click()
      await expectAccessible(page)
    })

    test('the tables and cards of a wishlist', async ({ page }) => {
      await openRoll(page)
      const list = new URL(page.url()).pathname.replace(/\/weapons.*/, '')
      await page.goto(`${list}?mine=true`)
      await expect(page.getByText('First roll')).toBeAttached()
      await expectAccessible(page)
      await page.goto(`${list}?mine=true&q=osmosis`)
      await expect(page.getByRole('button', { name: /^Picked in a roll/ })).toBeVisible()
      await expectAccessible(page)
      await page.goto('/lists')
      await expect(page.getByRole('link', { name: 'Raid drops' })).toBeVisible()
      await expectAccessible(page)
    })

    test('sharing', async ({ page, browser }) => {
      await openRoll(page)
      await page.getByRole('button', { name: 'More', exact: true }).click()
      const share = page.getByRole('menuitem', { name: 'Share' })
      await expect(page.getByRole('menuitem', { name: 'Edit details' })).toBeVisible()
      test.skip(!(await share.isVisible()), 'built without the address of a server')
      await share.click()
      await expect(page.getByRole('dialog', { name: 'Share “Raid drops”' })).toBeVisible()
      await expectAccessible(page)
      await page.getByRole('button', { name: 'Create links' }).click()
      await expect(page.getByRole('dialog')).toContainText('Everything is up to date.')
      await expectAccessible(page)
      const link = await page.getByRole('textbox', { name: 'Link to only look at it' }).inputValue()
      await page.getByRole('button', { name: 'Stop sharing' }).click()
      await expectAccessible(page)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByRole('button', { name: /^Shared/ })).toBeVisible()
      await expectAccessible(page)
      await page.goto('/lists')
      await expect(page.getByText('Shared', { exact: true })).toBeVisible()
      await expectAccessible(page)

      const context = await browser.newContext()
      const other = await context.newPage()
      await other.addInitScript((value) => localStorage.setItem('theme', value), theme)
      await other.goto(link)
      await expect(other.getByRole('button', { name: 'Open wishlist' })).toBeVisible()
      await expectAccessible(other)
      await other.getByRole('button', { name: 'Open wishlist' }).click()
      await other.getByRole('link', { name: 'Fatebringer (Timelost)' }).click()
      await expect(other.getByRole('button', { name: /^Shared/ })).toBeVisible()
      await expectAccessible(other)
      const dock = other.getByRole('button', { name: /Rolls and stats$/ })
      if (await dock.isVisible()) await dock.click()
      await expect(other.getByText('View only').filter({ visible: true })).toBeVisible()
      await expectAccessible(other)
      await other.goto(`${link}x`)
      await expect(other.getByRole('heading', { name: 'This link no longer works' })).toBeVisible()
      await expectAccessible(other)
      await context.close()
    })
  })
