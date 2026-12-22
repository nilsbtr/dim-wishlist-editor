import { readFile } from 'node:fs/promises'

import { expect, type Locator, type Page, test } from '@playwright/test'

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
})

/** Creates a wishlist through the interface. */
async function createList(page: Page, name: string) {
  await page.goto('/lists')
  await page.getByRole('button', { name: 'New wishlist' }).first().click()
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('button', { name: 'Create wishlist' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
}

/** Creates a wishlist and opens a weapon by searching for it. */
async function openWeapon(page: Page, query: string, name: string) {
  await createList(page, 'My wishlist')
  await page.getByRole('searchbox').fill(query)
  await weaponLink(page, name).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(name)
}

const weaponLink = (page: Page, name: string) =>
  page.getByRole('table', { name: 'Weapons' }).getByRole('link', { name, exact: true })

const crumb = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name })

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
const recent = (page: Page) =>
  page.getByRole('navigation', { name: 'Recently edited weapons' }).getByRole('link')

/** What the browser has stored. A test that reloads has to wait for it. */
const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const opening = indexedDB.open('dim-wishlist-editor')
        opening.addEventListener('error', () => reject(opening.error))
        opening.addEventListener('success', () => {
          const all = opening.result.transaction(['lists', 'sheets'])
          const lists = all.objectStore('lists').getAll()
          const sheets = all.objectStore('sheets').getAll()
          all.addEventListener('complete', () => {
            opening.result.close()
            resolve({ list: lists.result[0], sheets: sheets.result })
          })
        })
      }),
  )

async function exportList(page: Page, format: 'File for DIM' | 'Backup' = 'File for DIM') {
  await page.getByRole('button', { name: 'Export' }).click()
  await page.getByRole('button', { name: format }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download' }).click()
  const file = await (await download).path()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  return readFile(file, 'utf8')
}

test('the static home page leads to the wishlists', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('DIM Wishlist Editor')
  await page.getByRole('link', { name: 'View wishlists' }).click()
  await expect(page).toHaveURL('/lists')
  await expect(page.getByRole('heading', { name: 'No wishlists yet' })).toBeVisible()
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

  await expect
    .poll(() => stored(page))
    .toMatchObject({ sheets: [{ rolls: [{ verdict: 'good' }, { verdict: 'trash' }] }] })
  await page.reload()
  await showRolls(page)
  await expect(rolls(page)).toHaveCount(2)
  await expect(choices(page)).toHaveCount(2)
  await expect(page.getByRole('textbox', { name: 'Notes' })).toHaveValue('Bosses\nand more')
  await expect(page.getByRole('button', { name: 'Roll 2, trash' })).toBeVisible()
})

test('the explanation of a perk never blocks the rolls beside it', async ({ page }, {
  project,
}) => {
  test.skip(project.name === 'phone', 'Phones have no pointer that hovers')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await perk(page, 'Trait 2', 'Firefly').click()
  await expect(page.getByText('Can be enhanced.')).toBeVisible()
  await page.getByRole('button', { name: 'PvE', exact: true }).click({ timeout: 2000 })
  await expect(page.getByText('Can be enhanced.')).toBeHidden()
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

test('the export includes duplicates of a weapon, unless turned off', async ({ page }) => {
  await openWeapon(page, 'Sarpedon-D', 'Sarpedon-D')
  await perk(page, 'Trait 1', '').first().click()
  await page.getByRole('button', { name: /other versions?$/ }).click()
  await expect(page.getByText('Your rolls count for all of them.')).toBeVisible()
  await page.keyboard.press('Escape')

  const weaponsIn = (text: string) => new Set(text.match(/item=\d+/g)).size
  expect(weaponsIn(await exportList(page))).toBe(2)
  await page.getByRole('button', { name: 'Export' }).click()
  await expect(page.getByText('1 roll on 1 weapon and 1 duplicate, 2 lines')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Include duplicate weapons' }).uncheck()
  await expect(page.getByText('1 roll on 1 weapon, 1 line')).toBeVisible()
  await page.keyboard.press('Escape')
  expect(weaponsIn(await exportList(page))).toBe(1)
})

test('wishlists of the first editor are copied once', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open('wishlist-editor', 40)
        opening.addEventListener('error', () => reject(opening.error))
        opening.addEventListener('upgradeneeded', () => {
          opening.result.createObjectStore('weapons', { keyPath: 'hash' })
          const lists = opening.result.createObjectStore('wishlists', { keyPath: 'id' })
          lists.createIndex('updatedAt', 'updatedAt')
          const roll = { id: 'b', usage: 'pvp', notes: 'From before', createdAt: 1, updatedAt: 1 }
          const both = [
            { ...roll, perkHashes: [[], [], [], [1774574192]] },
            { ...roll, notes: 'Second', perkHashes: [] },
          ]
          const weapons = { 4184168210: { weaponHash: 4184168210, rolls: both } }
          const list = { id: 'a', name: 'Old favourites', description: '', weapons }
          lists.add({ ...list, createdAt: 1, updatedAt: 1 })
        })
        opening.addEventListener('success', () => {
          opening.result.close()
          resolve()
        })
      }),
  )
  await page.goto('/lists')
  await page.getByRole('link', { name: 'Old favourites' }).click()
  await weaponLink(page, 'Fatebringer').click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fatebringer')
  const text = await exportList(page)
  expect(text).toMatch(/PvP: From before\ndimwishlist:item=4184168210&perks=1774574192\n/)
  expect(text.indexOf('From before')).toBeLessThan(text.indexOf('Second'))

  await page.goto('/lists')
  await page.getByRole('button', { name: 'Actions for Old favourites' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete wishlist' }).click()
  await expect(page.getByRole('heading', { name: 'No wishlists yet' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'No wishlists yet' })).toBeVisible()
})

test('edited weapons collect themselves in the bar', async ({ page }) => {
  await openWeapon(page, 'Gjallarhorn', 'Gjallarhorn')
  const open = async (name: string) => {
    await page.getByRole('button', { name: /^Search weapons or perks/ }).click()
    await page.getByRole('combobox', { name: 'Search weapons or perks' }).fill(name)
    await page.getByRole('option', { name }).first().click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText(name)
  }
  // It was only opened, so it leaves with the next one.
  await expect(recent(page)).toHaveCount(1)
  await open('Fatebringer')
  await expect(recent(page)).toHaveCount(1)
  await pick(page, 'Trait 1', 'Osmosis')

  await open('Funnelweb')
  await expect(recent(page)).toHaveCount(2)
  await page.getByRole('group', { name: 'Barrel' }).getByRole('button').first().click()
  await recent(page).filter({ hasText: 'Fatebringer' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fatebringer')
  await expect(recent(page)).toHaveText([/^Funnelweb/, /^Fatebringer/])

  // Editing it brings it to the front, also after a reload.
  await pick(page, 'Trait 1', 'Keep Away')
  await expect(recent(page)).toHaveText([/^Fatebringer/, /^Funnelweb/])
  const opened = Number(/weapons\/(\d+)/.exec(page.url())![1])
  await expect
    .poll(() => stored(page))
    .toMatchObject({ list: { recent: [opened, expect.any(Number)] } })
  await page.reload()
  await expect(recent(page)).toHaveText([/^Fatebringer/, /^Funnelweb/])
})

test('filters, sorting and search stay when coming back from a weapon', async ({ page }) => {
  await createList(page, 'My wishlist')
  if (await page.getByRole('button', { name: 'Filters' }).isVisible())
    await page.getByRole('button', { name: 'Filters' }).click()
  await page.getByRole('button', { name: 'Void', exact: true }).click()
  if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape')
  await page.getByRole('searchbox').fill('hand cannon')
  await page.getByRole('button', { name: 'Weapon', exact: true }).click()

  const table = page.getByRole('table', { name: 'Weapons' })
  const first = table.getByRole('link').first()
  await expect(first).toHaveText(/^[A-B]/)
  await expect(page).toHaveURL(/sort=name/)
  const name = await first.innerText()
  await first.click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(name)
  await crumb(page, 'My wishlist').click()
  await expect(table.getByRole('link').first()).toHaveText(name)
  await expect(page.getByRole('searchbox')).toHaveValue('hand cannon')
})

test('a weapon that is opened right after typing keeps the search', async ({ page }) => {
  await createList(page, 'My wishlist')
  const table = page.getByRole('table', { name: 'Weapons' })
  await page.getByRole('searchbox').fill('gjallarhorn')
  await page.getByRole('searchbox').press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Gjallarhorn')
  await page.goBack()
  await expect(table.getByRole('link').first()).toHaveText('Gjallarhorn')
  await expect(page.getByRole('searchbox')).toHaveValue('gjallarhorn')
})

test('a wishlist can be renamed, exported, deleted and imported again', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  const backup = await exportList(page, 'Backup')

  await crumb(page, 'My wishlist').click()
  await crumb(page, 'Wishlists').click()
  const card = page.getByRole('article')
  await expect(card).toContainText('1 roll')
  await card.getByRole('button', { name: 'Actions for My wishlist' }).click()
  await page.getByRole('menuitem', { name: 'Edit details' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Raids')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(card).toContainText('Raids')

  await card.getByRole('button', { name: 'Actions for Raids' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete wishlist' }).click()
  await expect(page.getByRole('heading', { name: 'No wishlists yet' })).toBeVisible()

  await page.getByRole('button', { name: 'Import' }).first().click()
  const file = page.getByLabel('Wishlist file')
  await file.setInputFiles({
    name: 'holiday.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('nothing to see here'),
  })
  await expect(page.getByRole('alert')).toContainText('no rolls')
  await file.setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backup),
  })
  await expect(page.getByText('1 roll on 1 weapon')).toBeVisible()
  await page.getByRole('button', { name: 'Add wishlist' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My wishlist')
  await expect(weaponLink(page, 'Fatebringer')).toHaveCount(1)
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
  await page.getByRole('combobox', { name: 'Search weapons or perks' }).fill('gjallarhorn')
  await expect(page.getByRole('option', { name: /^Gjallarhorn/ })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Gjallarhorn')
  await recent(page).filter({ hasText: 'Fatebringer' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fatebringer')

  await page.keyboard.press('?')
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
  await page.keyboard.press('Escape')
  await crumb(page, 'My wishlist').click()
  await page.keyboard.press('/')
  await page.keyboard.type('hand cannon')
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'false')
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('[data-index="0"]')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('[data-index="1"]')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/weapons\/\d+\?q=hand/)
})

test('the bar keeps the active search and puts it in the middle', async ({ page }, { project }) => {
  await createList(page, 'My wishlist')
  const offCenter = async (field: Locator) => {
    const box = (await field.boundingBox())!
    return Math.abs(box.x + box.width / 2 - page.viewportSize()!.width / 2)
  }
  if (project.name === 'desktop')
    expect(await offCenter(page.getByRole('searchbox'))).toBeLessThan(2)
  await page.getByRole('searchbox').fill('timelost explosive payload + firefly')
  await weaponLink(page, 'Fatebringer (Timelost)').first().click()
  await expect(page.getByRole('link', { name: 'light.gg' })).toHaveAttribute(
    'href',
    /\/db\/items\/\d+\/$/,
  )

  const search = page.getByRole('button', { name: /^Search weapons or perks/ })
  await expect(search).toHaveAccessibleName(/explosive payload \+ firefly$/)
  if (project.name === 'desktop') expect(await offCenter(search)).toBeLessThan(2)
  await search.click()
  const field = page.getByRole('combobox', { name: 'Search weapons or perks' })
  await expect(field).toHaveValue('timelost explosive payload + firefly')
})

test('unknown addresses say so', async ({ page }) => {
  await page.goto('/lists/nope')
  await expect(page.getByRole('heading')).toHaveText('This wishlist is not in this browser')
  await page.goto('/nope')
  await expect(page.getByRole('heading')).toHaveText('This page does not exist')
  await createList(page, 'My wishlist')
  await page.goto(`${new URL(page.url()).pathname}/weapons/1`)
  await expect(page.getByRole('heading')).toHaveText('This weapon does not exist')
})
