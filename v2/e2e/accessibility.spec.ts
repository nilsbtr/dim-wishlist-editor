import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

/** Checks what is on screen against the WCAG rules that a program can test. */
async function expectAccessible(page: Page) {
  // Colors are measured, so nothing may be half faded in.
  await page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)))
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

    await page.getByRole('button', { name: 'Export' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAccessible(page)
    await page.getByRole('button', { name: 'Link for DIM' }).click()
    await expectAccessible(page)
    await page.keyboard.press('Escape')

    await page.goto('/lists')
    await expect(page.getByRole('link', { name: 'Raid drops' })).toBeVisible()
    await expectAccessible(page)
  })
