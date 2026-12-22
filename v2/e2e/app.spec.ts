import { expect, type Page, test } from '@playwright/test'

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
})

/** Creates a wishlist through the interface and opens a weapon by searching for it. */
async function openWeapon(page: Page, query: string, name: string) {
  await page.goto('/lists')
  await page.getByRole('button', { name: 'New wishlist' }).click()
  await page.getByRole('searchbox').fill(query)
  await page.getByRole('link', { name }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
}

const perk = (page: Page, column: string, name: string) =>
  page.getByRole('group', { name: column, exact: true }).getByRole('button', { name })
const rolls = (page: Page) => page.getByRole('list', { name: 'Rolls' }).getByRole('listitem')

test('the static landing page leads to the wishlists', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tell DIM which rolls to keep.')
  await page.getByRole('link', { name: 'Your wishlists' }).click()
  await expect(page).toHaveURL('/lists')
})

test('picking perks builds a roll that is still there after a reload', async ({ page }) => {
  await openWeapon(page, 'timelost explosive payload + firefly', 'Fatebringer (Timelost)')
  await expect(page.getByText('No rolls yet.')).toBeVisible()

  await perk(page, 'Barrel', 'Smallbore').click()
  await perk(page, 'Barrel', 'Full Bore').click()
  await perk(page, 'Trait 2', 'Firefly').click()
  const summary = 'Smallbore or Full Bore, and Firefly. Exports 2 lines.'
  await expect(page.getByText(summary)).toBeVisible()

  await page.getByRole('button', { name: 'PvE', exact: true }).click()
  await page.getByLabel('Notes').fill('Bosses\nand more')
  await page.getByRole('button', { name: 'Add roll' }).click()
  await perk(page, 'Trait 1', 'Osmosis').click()
  await page.getByRole('button', { name: 'Trash', exact: true }).click()
  await expect(rolls(page)).toHaveCount(2)

  await page.reload()
  await expect(rolls(page)).toHaveCount(2)
  await expect(page.getByText(summary)).toBeVisible()
  await expect(page.getByLabel('Notes')).toHaveValue('Bosses\nand more')
})

test('undo and redo go through every step', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await perk(page, 'Trait 1', 'Osmosis').click()
  await perk(page, 'Trait 1', 'Keep Away').click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Osmosis. Exports 1 line.')).toBeVisible()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.getByText('No rolls yet.')).toBeVisible()
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(page.getByText('Osmosis or Keep Away. Exports 2 lines.')).toBeVisible()
})

test('rolls can be copied to other versions', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await perk(page, 'Trait 2', 'Firefly').click()
  await page.getByRole('button', { name: '3 other versions' }).click()
  await page.getByRole('button', { name: 'Copy 1 roll to all 3' }).click()
  await expect(page.getByText('Copied 1 roll.')).toHaveCount(3)
})

test('the export contains good and trash rolls', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await perk(page, 'Trait 1', 'Osmosis').click()
  await page.getByRole('button', { name: 'Trash', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export' }).click()
  const file = await (await download).createReadStream()
  const text = (await file.toArray()).join('')
  expect(text).toMatch(/^title:My wishlist\n/)
  expect(text).toMatch(/\ndimwishlist:item=-\d+&perks=1774574192\n$/)
})

test('the grid works with the keyboard', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'Phones stack the columns')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await perk(page, 'Barrel', 'Arrowhead Brake').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Space')
  await expect(perk(page, 'Magazine', 'Appended Mag')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('n')
  await expect(page.getByText('New roll.')).toBeVisible()
  await page.keyboard.press('1')
  await expect(page.getByText('Appended Mag. Exports 1 line.')).toBeVisible()
})

test('an unknown wishlist says so', async ({ page }) => {
  await page.goto('/lists/nope')
  await expect(page.getByRole('heading')).toHaveText('This wishlist is not in this browser')
})
