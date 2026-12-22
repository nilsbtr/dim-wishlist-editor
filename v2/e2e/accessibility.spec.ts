import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

/** Checks what is on screen against the WCAG rules that a program can test. */
async function expectAccessible(page: Page) {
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
    .analyze()
  expect
    .soft(
      violations.flatMap(({ id, nodes }) =>
        nodes.map(({ target, any }) => `${id}: ${target.join(' ')} ${any[0]?.message ?? ''}`),
      ),
    )
    .toEqual([])
}

for (const theme of ['dark', 'light'])
  test(`every page is accessible in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('theme', value), theme)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await expect(page.getByText('Thumbs-up in DIM')).toBeVisible()
    await expectAccessible(page)

    await page.goto('/lists')
    await expect(page.getByRole('heading', { name: 'No wishlists yet' })).toBeVisible()
    await expectAccessible(page)

    await page.getByRole('button', { name: 'New wishlist' }).first().click()
    await page.getByRole('textbox', { name: 'Name' }).fill('Raid drops')
    await expectAccessible(page)
    await page.getByRole('button', { name: 'Create wishlist' }).click()
    await expect(page.getByRole('table', { name: 'Weapons' })).toBeVisible()
    await expectAccessible(page)

    await page.getByRole('searchbox').fill('Fatebringer (Timelost)')
    await page.getByRole('link', { name: 'Fatebringer (Timelost)' }).first().click()
    const traits = page.getByRole('group', { name: 'Trait 1' }).getByRole('button')
    await traits.nth(0).click()
    await traits.nth(1).click()
    await expectAccessible(page)

    const dock = page.getByRole('button', { name: /Rolls and stats$/ })
    const isSmall = await dock.isVisible()
    if (isSmall) {
      await dock.click()
      await expectAccessible(page)
      await page.getByRole('button', { name: 'Stats and test' }).click()
    }
    await page.getByRole('button', { name: 'Test a drop' }).click()
    await expect(page.getByRole('button', { name: 'Drop again' })).toBeVisible()
    await expect(
      page.getByText(/Thumbs-up from roll 1|DIM leaves it unmarked/).filter({ visible: true }),
    ).toBeVisible()
    await expectAccessible(page)
    if (isSmall) await page.getByRole('button', { name: 'Done' }).click()

    await page.getByRole('button', { name: 'Export' }).click()
    await expect(page.getByRole('dialog', { name: 'Export' })).toBeVisible()
    await page.getByText('Options', { exact: true }).click()
    await expectAccessible(page)
    await page.getByRole('button', { name: 'Link for DIM' }).click()
    await expectAccessible(page)
    await page.keyboard.press('Escape')

    await page.goto(`${new URL(page.url()).pathname.replace(/\/weapons.*/, '')}?mine=true`)
    await expect(page.getByText('First roll')).toBeAttached()
    await expectAccessible(page)

    await page.goto('/lists')
    await expect(page.getByRole('link', { name: 'Raid drops' })).toBeVisible()
    await expectAccessible(page)
  })
