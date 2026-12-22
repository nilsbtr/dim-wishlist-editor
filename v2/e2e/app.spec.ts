import { expect, test } from '@playwright/test'

test('the static landing page leads to the browser-only editor', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(error.message))

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tell DIM which rolls to keep.')
  await page.getByRole('link', { name: 'Your wishlists' }).click()
  await expect(page).toHaveURL('/lists')

  await page.reload()
  const button = page.getByRole('button')
  await button.click()
  await expect(button).toHaveText('Clicked 1')
  expect(problems).toEqual([])
})
