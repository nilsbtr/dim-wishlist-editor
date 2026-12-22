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
  await page.getByRole('button', { name }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
}

/** Small screens keep the rolls in a drawer. */
const dock = (page: Page) => page.getByRole('button', { name: /notes, stats|Pick its first perk/ })
async function showRolls(page: Page) {
  if (await dock(page).isVisible()) await dock(page).click()
}
async function hideRolls(page: Page) {
  if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape')
}

async function pick(page: Page, column: string, ...names: string[]) {
  await hideRolls(page)
  for (const name of names) await perk(page, column, name).click()
}

const perk = (page: Page, column: string, name: string) =>
  page.getByRole('group', { name: column, exact: true }).getByRole('button', { name })
const rolls = (page: Page) => page.getByRole('list', { name: 'Rolls' }).getByRole('listitem')
const choices = (page: Page) => rolls(page).getByRole('button', { name: /choice \d/ })

async function exportList(page: Page) {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export' }).click()
  const file = await (await download).createReadStream()
  return (await file.toArray()).join('')
}

test('the static landing page leads to the wishlists', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tell DIM which rolls to keep.')
  await page.getByRole('link', { name: 'Your wishlists' }).click()
  await expect(page).toHaveURL('/lists')
})

test('picking perks builds rolls that are still there after a reload', async ({ page }) => {
  await openWeapon(page, 'timelost explosive payload + firefly', 'Fatebringer (Timelost)')
  await showRolls(page)
  await expect(page.getByText('Your first roll').filter({ visible: true })).toBeVisible()

  await pick(page, 'Barrel', 'Smallbore', 'Full Bore')
  await pick(page, 'Trait 2', 'Firefly')
  await showRolls(page)
  await expect(choices(page)).toHaveCount(2)
  await expect(rolls(page).first()).toContainText('Firefly')
  await expect(rolls(page).first()).toContainText('2 combinations.')

  await page.getByRole('button', { name: 'PvE', exact: true }).click()
  await page.getByRole('textbox', { name: 'Notes' }).fill('Bosses\nand more')
  await page.getByRole('button', { name: 'Add roll' }).click()
  await pick(page, 'Trait 1', 'Osmosis')
  await showRolls(page)
  await page.getByRole('button', { name: 'Trash', exact: true }).click()
  await expect(rolls(page)).toHaveCount(2)

  await page.reload()
  await showRolls(page)
  await expect(rolls(page)).toHaveCount(2)
  await expect(choices(page)).toHaveCount(2)
  await expect(page.getByRole('textbox', { name: 'Notes' })).toHaveValue('Bosses\nand more')
  await expect(page.getByRole('button', { name: 'Roll 2, trash' })).toBeVisible()
})

test('undo and redo go through every step', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  const [osmosis, keepAway] = ['Osmosis', 'Keep Away'].map((name) => perk(page, 'Trait 1', name))
  await osmosis!.click()
  await keepAway!.click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(keepAway!).toHaveAttribute('aria-pressed', 'false')
  await expect(osmosis!).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(osmosis!).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(keepAway!).toHaveAttribute('aria-pressed', 'true')
})

test('dragging a perk changes which one DIM prefers', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Barrel', 'Smallbore', 'Full Bore', 'Arrowhead Brake')
  await showRolls(page)
  await expect(choices(page)).toHaveText(['1', '2', '3'])
  await expect(choices(page).first()).toHaveAccessibleName(/^Smallbore/)

  const [from, to] = [choices(page).nth(2), choices(page).nth(0)]
  await from.dragTo(to, { steps: 8 })
  await expect(choices(page).first()).toHaveAccessibleName(/^Arrowhead Brake/)
  await hideRolls(page)
  await expect(perk(page, 'Barrel', 'Smallbore')).toHaveText(/^2/)

  const lines = (await exportList(page)).match(/^dimwishlist:.+$/gm)!
  const [arrowhead, smallbore, fullBore] = ['839105230', '1482024992', '202670084']
  expect(lines.map((line) => line.split('perks=')[1])).toEqual([arrowhead, smallbore, fullBore])
})

test('rolls can be moved with the mouse and with the keyboard', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  for (const [index, name] of ['Osmosis', 'Keep Away'].entries()) {
    if (index > 0) {
      await showRolls(page)
      await page.getByRole('button', { name: 'Add roll' }).click()
    }
    await pick(page, 'Trait 1', name)
  }
  await showRolls(page)
  const order = page.getByRole('list', { name: 'Rolls' })
  await expect(rolls(page).nth(1)).toContainText('Keep Away')

  const handle = (number: number) => page.getByRole('button', { name: `Move roll ${number}` })
  await handle(2).dragTo(handle(1), { steps: 8 })
  await expect(rolls(page).nth(0)).toContainText('Keep Away')
  await expect(order.getByRole('button', { name: /^Roll 2, good.+Osmosis/ })).toBeVisible()

  // The next move can only start when the card has settled.
  const moving = page.locator('[data-dnd-dragging]')
  await expect(moving).toHaveCount(0)

  // The other one is closed now and moves just the same.
  await handle(2).dragTo(handle(1), { steps: 8 })
  await expect(rolls(page).nth(1)).toContainText('Keep Away')

  await expect(moving).toHaveCount(0)
  await handle(2).focus()
  await page.keyboard.press('Space')
  await expect(moving).toBeVisible()
  // The library needs a moment before it listens to the arrow keys.
  await expect(async () => {
    await page.keyboard.press('ArrowUp')
    await expect(rolls(page).nth(0)).toContainText('Keep Away', { timeout: 300 })
  }).toPass()
  await page.keyboard.press('Space')
  await expect(moving).toHaveCount(0)
  await expect(rolls(page).nth(0)).toContainText('Keep Away')
  await expect(order.getByRole('button', { name: /^Roll 2, good.+Osmosis/ })).toBeVisible()
})

test('rolls can be copied to other versions', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 2', 'Firefly')
  await page.getByRole('button', { name: '3 other versions' }).click()
  await page.getByRole('button', { name: 'Copy 1 roll to all 3' }).click()
  await expect(page.getByText('Copied 1 roll.')).toHaveCount(3)
})

test('the export contains good and trash rolls', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await showRolls(page)
  await page.getByRole('button', { name: 'Trash', exact: true }).click()
  await hideRolls(page)
  const text = await exportList(page)
  expect(text).toMatch(/^title:My wishlist\n/)
  expect(text).toMatch(/\ndimwishlist:item=-\d+&perks=1774574192\n$/)
})

test('everything works with the keyboard', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'Phones have no keyboard')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await perk(page, 'Barrel', 'Arrowhead Brake').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Space')
  await expect(perk(page, 'Magazine', 'Appended Mag')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('n')
  await expect(page.getByText('Roll 2')).toBeVisible()
  await page.keyboard.press('1')
  await expect(rolls(page).first()).toContainText('Appended Mag')

  await page.keyboard.press('/')
  await page.getByRole('searchbox').fill('gjallarhorn')
  await expect(page.getByRole('button', { name: /^Gjallarhorn/ })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gjallarhorn')
  await page.getByRole('link', { name: /Fatebringer/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fatebringer')
})

test('an unknown wishlist says so', async ({ page }) => {
  await page.goto('/lists/nope')
  await expect(page.getByRole('heading')).toHaveText('This wishlist is not in this browser')
})
