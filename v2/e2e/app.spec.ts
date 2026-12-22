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
const dock = (page: Page) => page.getByRole('button', { name: /Rolls and stats$/ })
async function showRolls(page: Page) {
  if (await dock(page).isVisible()) await dock(page).click()
}
async function hideRolls(page: Page) {
  if (await page.getByRole('dialog', { name: 'Rolls' }).isVisible())
    await page.keyboard.press('Escape')
}

/** In the drawer they are behind their own tab, elsewhere they are always there. */
async function showTab(page: Page, name: string | RegExp) {
  const tab = page.getByRole('dialog', { name: 'Rolls' }).getByRole('button', { name })
  if (await tab.isVisible()) await tab.click()
}

/** Small screens keep the links and the versions of a weapon behind a button. */
async function showDetails(page: Page) {
  const details = page.getByRole('button', { name: 'Details' })
  if (await details.isVisible()) await details.click()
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
  await expect(page.getByRole('button', { name: 'Downloaded' })).toBeVisible()
  const file = await (await download).path()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  return readFile(file, 'utf8')
}

test('the static home page shows how it works and leads to the wishlists', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('DIM Wishlist Editor')
  const example = page.getByRole('region', { name: 'Try it' })
  await expect(example).toContainText(
    'DIM looks for Explosive Payload or Kinetic Tremors, and Firefly.',
  )
  // The first copy drops by itself and is judged again after every change.
  await expect(example).toContainText('Thumbs-up in DIM')
  await perk(page, 'Trait 2', 'Firefly').click()
  await perk(page, 'Trait 2', 'Frenzy').click()
  await expect(example).toContainText('and Frenzy.')
  await expect(example).toContainText('DIM leaves it unmarked')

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
  await expect(rolls(page).first()).toContainText('2 combinations')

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
  await expect(page.getByRole('group', { name: 'Trait 1' })).toBeVisible()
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
  const explanation = page.getByText('Can be enhanced.')
  await perk(page, 'Trait 2', 'Firefly').hover()
  await expect(explanation).toBeVisible()
  // It covers the next column, so it makes room as soon as the perk is picked.
  await perk(page, 'Trait 2', 'Firefly').click()
  await expect(explanation).toBeHidden()
  await perk(page, 'Trait 2', 'Frenzy').hover()
  await expect(explanation).toBeVisible()
  await page.getByRole('button', { name: 'PvE', exact: true }).click({ timeout: 2000 })
  await expect(explanation).toBeHidden()
  // The same for a test drop that starts with the keyboard.
  await perk(page, 'Trait 2', 'Frenzy').hover()
  await expect(explanation).toBeVisible()
  await page.keyboard.press('t')
  await expect(explanation).toBeHidden()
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
  await showDetails(page)
  await page.getByRole('button', { name: '3 other versions' }).click()
  await page.getByRole('button', { name: 'Copy to Fatebringer (Timelost), Heresy' }).click()
  await expect(page.getByText('Copied 1 roll.')).toHaveCount(1)
  await page.getByRole('button', { name: 'Copy 1 roll to the other 2' }).click()
  await expect(page.getByText('Copied 1 roll.')).toHaveCount(3)
  await expect(page.getByRole('button', { name: /^Copy/ })).toHaveCount(0)
})

test('only the file that was downloaded says so', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await page.getByRole('button', { name: 'Export' }).click()
  await page.getByRole('button', { name: 'Backup' }).click()
  await page.getByRole('button', { name: 'Download' }).click()
  await expect(page.getByRole('button', { name: 'Downloaded' })).toBeVisible()
  await page.getByRole('button', { name: 'File for DIM' }).click()
  await expect(page.getByRole('button', { name: 'Download', exact: true })).toBeVisible()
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
  await showDetails(page)
  await page.getByRole('button', { name: /other versions?$/ }).click()
  await expect(page.getByText('Your rolls count for all of them.')).toBeVisible()
  await page.keyboard.press('Escape')

  const weaponsIn = (text: string) => new Set(text.match(/item=\d+/g)).size
  expect(weaponsIn(await exportList(page))).toBe(2)
  await page.getByRole('button', { name: 'Export' }).click()
  await expect(page.getByText('2 lines')).toBeVisible()
  await expect(page.getByText('only full matches, PvE and PvP in notes, 1 duplicate')).toBeVisible()
  await page.getByText('Options', { exact: true }).click()
  await page.getByRole('checkbox', { name: 'Include duplicate weapons' }).uncheck()
  await expect(page.getByText('1 line', { exact: false }).last()).toBeVisible()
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
  // All of the card opens the list, not only its name.
  await card.click({ position: { x: 200, y: 20 } })
  await expect(page.getByRole('table', { name: 'Weapons' })).toContainText('Osmosis')
  await crumb(page, 'Wishlists').click()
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

test('a deleted roll can be brought back, and its neighbour opens', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  for (const name of ['Osmosis', 'Keep Away', 'To the Pain']) {
    await pick(page, 'Trait 1', name)
    await showRolls(page)
    if (name !== 'To the Pain') await page.getByRole('button', { name: 'Add roll' }).click()
  }
  await page.getByRole('button', { name: /^Roll 2, good/ }).click()
  await page.getByRole('button', { name: 'Actions for roll 2' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await expect(rolls(page)).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Roll 1, good.+Osmosis/ })).toBeVisible()

  await expect(page.getByText('Roll 2 deleted')).toBeVisible()
  await page.locator('[data-toast]').getByRole('button', { name: 'Undo' }).click()
  await expect(rolls(page)).toHaveCount(3)
  await expect(rolls(page).nth(1)).toContainText('Keep Away')

  // Undoing it another way must not leave a second way back.
  await expect(page.locator('[data-toast]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Actions for roll 2' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await expect(page.getByText('Roll 2 deleted')).toBeVisible()
  await hideRolls(page)
  await expect(page.getByRole('dialog', { name: 'Rolls' })).toHaveCount(0)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.locator('[data-toast]')).toHaveCount(0)
  await showRolls(page)
  await expect(rolls(page)).toHaveCount(3)
})

test('undoing a copy to other versions stays on the open weapon', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 2', 'Firefly')
  const { href } = new URL(page.url())
  await showDetails(page)
  await page.getByRole('button', { name: '3 other versions' }).click()
  await page.getByRole('button', { name: 'Copy 1 roll to all 3' }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Redo' })).toBeEnabled()
  expect(page.url()).toBe(href)
  await expect(perk(page, 'Trait 2', 'Firefly')).toHaveAttribute('aria-pressed', 'true')
  await expect(recent(page)).toHaveCount(1)
})

test('a weapon that is picked right after typing is the right one', async ({ page }, {
  project,
}) => {
  test.skip(project.name === 'phone', 'Phones have no keyboard')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  const search = async (text: string, ...keys: string[]) => {
    await page.keyboard.press('/')
    await expect(page.getByRole('combobox', { name: 'Search weapons or perks' })).toBeFocused()
    await page.keyboard.type(text)
    for (const key of keys) await page.keyboard.press(key)
  }
  // Fatebringer is offered as long as nothing is typed.
  await search('gjallarhorn', 'Enter')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Gjallarhorn')
  await page.getByRole('group', { name: 'Barrel' }).getByRole('button').first().click()
  await search('dream breaker', 'ArrowDown', 'Enter')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dream Breaker')

  // The open weapon can be picked for another search too.
  await search('dream breaker', 'Enter')
  await expect(page).toHaveURL(/q=dream/)
  const address = new URL(page.url()).pathname
  await search('kinetic tremors', 'Escape')
  await expect(page).toHaveURL(new RegExp(address))
})

test('a duplicated roll is not a mistake', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await showRolls(page)
  await page.getByRole('button', { name: 'Actions for roll 1' }).click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(rolls(page).nth(1)).toContainText('Same perks as roll 1.')
  await expect(page.getByRole('button', { name: 'Move it above' })).toHaveCount(0)
  await pick(page, 'Trait 2', 'Firefly')
  await showRolls(page)
  await expect(rolls(page).nth(1)).toContainText('Roll 1 comes first')
  await page.getByRole('button', { name: 'Move it above' }).click()
  await expect(rolls(page).filter({ hasText: 'comes first' })).toHaveCount(0)
})

test('the result of a test drop leads to its roll', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await showRolls(page)
  await page.getByRole('button', { name: 'Add roll' }).click()
  await showRolls(page)
  await showTab(page, 'Stats and test')
  await page.getByRole('button', { name: 'Test a drop' }).click()
  const [link, miss] = ['Open roll 1', 'Drop one that fits'].map((name) =>
    page.getByRole('button', { name }),
  ) as [Locator, Locator]
  await expect(link.or(miss)).toBeVisible()
  if (await miss.isVisible()) await miss.click()
  await link.click()
  await expect(rolls(page).getByRole('button', { name: 'PvE', exact: true })).toBeVisible()
  await expect
    .poll(() => rolls(page).evaluate((card) => card.contains(document.activeElement)))
    .toBe(true)
})

test('a test drop shows what DIM makes of it', async ({ page }, { project }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await pick(page, 'Trait 2', 'Firefly')
  await showRolls(page)
  await page.getByRole('button', { name: 'PvE', exact: true }).click()
  await showTab(page, 'Stats and test')
  await page.getByRole('button', { name: 'Test a drop' }).click()
  // On small screens it is in the drawer and also, hidden, on the page.
  const result = (text: string) => page.getByText(text).filter({ visible: true })
  const [match, miss] = [result('Thumbs-up from roll 1'), result('DIM leaves it unmarked')]
  await expect(match.or(miss)).toBeVisible()
  if (await miss.isVisible()) await page.getByRole('button', { name: 'Drop one that fits' }).click()
  await expect(match).toBeVisible()
  await expect(result('DIM shows “PvE”')).toBeVisible()

  // The board points out what this copy has, and for which roll.
  await hideRolls(page)
  for (const [column, name] of [
    ['Trait 1', 'Osmosis'],
    ['Trait 2', 'Firefly'],
  ] as const) {
    await expect(perk(page, column, name)).toHaveAttribute('data-mark', 'good')
    await expect(perk(page, column, name)).toContainText('Roll 1')
  }
  await expect(page.getByRole('group', { name: 'Barrel' }).locator('[data-mark]')).toHaveCount(1)

  // The copy stays the same while the roll changes.
  await showRolls(page)
  await showTab(page, /^Rolls/)
  await page.getByRole('button', { name: 'Trash', exact: true }).click()
  await showTab(page, 'Stats and test')
  await expect(result('Thumbs-down from roll 1')).toBeVisible()
  if (project.name === 'phone') return
  await perk(page, 'Trait 1', 'Osmosis').click()
  await perk(page, 'Trait 1', 'Keep Away').click()
  await expect(miss).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Test a drop' })).toBeVisible()
  await page.keyboard.press('t')
  await expect(page.getByRole('button', { name: 'Drop again' })).toBeVisible()
})

test('keys do nothing behind an open window', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'Phones have no keyboard')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await page.keyboard.press('?')
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
  for (const key of ['d', 'n', 't', 'Backspace', 'ControlOrMeta+z']) await page.keyboard.press(key)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(rolls(page)).toHaveCount(1)
  await expect(perk(page, 'Trait 1', 'Osmosis')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Test a drop' })).toBeVisible()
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
  await expect(page.getByText('Pick a perk to start it.')).toBeVisible()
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
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fatebringer (Timelost)')
  await showDetails(page)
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

test('changes that could not be saved are kept and saved later', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  const setBroken = (isBroken: boolean) =>
    page.evaluate((value) => {
      const store = IDBObjectStore.prototype as unknown as Record<
        string,
        (...args: unknown[]) => unknown
      >
      const original = (store['original'] ??= store['put']!)
      store['put'] = value
        ? () => {
            throw new DOMException('Full', 'QuotaExceededError')
          }
        : original
    }, isBroken)

  await setBroken(true)
  await pick(page, 'Trait 1', 'Osmosis')
  const warning = page.getByRole('alert')
  await expect(warning).toContainText('Your changes to “My wishlist” are not saved yet.')

  // It follows the player, and nothing is lost on the way.
  await crumb(page, 'My wishlist').click()
  await crumb(page, 'Wishlists').click()
  await expect(warning).toBeVisible()
  await page.getByRole('link', { name: 'My wishlist' }).click()
  await page.getByRole('button', { name: 'In this list' }).click()
  await weaponLink(page, 'Fatebringer').click()
  await expect(perk(page, 'Trait 1', 'Osmosis')).toHaveAttribute('aria-pressed', 'true')
  await pick(page, 'Trait 2', 'Firefly')

  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(warning).toBeVisible()
  await setBroken(false)
  // It also tries again by itself, every five seconds.
  await expect(warning).toHaveCount(0, { timeout: 9000 })
  await expect(page.getByText('Everything is saved again')).toBeVisible()
  await page.reload()
  for (const [column, name] of [
    ['Trait 1', 'Osmosis'],
    ['Trait 2', 'Firefly'],
  ] as const)
    await expect(perk(page, column, name)).toHaveAttribute('aria-pressed', 'true')
})

test('a wishlist can be duplicated, and a deleted one comes back', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await crumb(page, 'My wishlist').click()
  await crumb(page, 'Wishlists').click()
  await page.getByRole('button', { name: 'Actions for My wishlist' }).click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  const copy = page.getByRole('article').filter({ hasText: 'My wishlist copy' })
  await expect(copy).toContainText('1 roll on 1 weapon')

  await page.getByRole('button', { name: 'Actions for My wishlist copy' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete wishlist' }).click()
  await expect(copy).toHaveCount(0)
  await page.locator('[data-toast]').getByRole('button', { name: 'Undo' }).click()
  await expect(copy).toContainText('1 roll on 1 weapon')
  await page.getByRole('link', { name: 'My wishlist copy' }).click()
  await expect(page.getByRole('table', { name: 'Weapons' })).toContainText('Osmosis')
})

test('the rolls of a wishlist can be filtered', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await showRolls(page)
  await page.getByRole('button', { name: 'Add roll' }).click()
  // The first roll covers this one, so DIM never shows it.
  await pick(page, 'Trait 1', 'Osmosis')
  await pick(page, 'Trait 2', 'Firefly')
  await showRolls(page)
  await page.getByRole('button', { name: 'Trash', exact: true }).click()
  await hideRolls(page)
  await page.getByRole('button', { name: 'Export' }).click()
  await expect(page.getByRole('dialog')).toContainText('1 roll will never show up in DIM')
  await page.getByRole('link', { name: 'Show 1 weapon' }).click()

  const table = page.getByRole('table', { name: 'Weapons' })
  await expect(page).toHaveURL(/roll=/)
  await expect(table.getByRole('link')).toHaveCount(1)
  await expect(table).toContainText('1 roll never shown in DIM')
  // What stands for the weapon is the roll that fits, not the first one.
  await expect(table.getByText('Osmosis + Firefly').filter({ visible: true })).toBeVisible()

  const filter = async (name: string) => {
    if (await page.getByRole('button', { name: 'Filters' }).isVisible())
      await page.getByRole('button', { name: 'Filters' }).click()
    await page.getByRole('button', { name, exact: true }).click()
    if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape')
  }
  await filter('Good')
  await expect(page.getByRole('heading', { name: 'Nothing matches' })).toBeVisible()
  await page.getByRole('button', { name: 'Clear search and filters' }).click()
  await expect(table.getByText('Firefly').filter({ visible: true })).toHaveCount(0)

  // A step back is announced, because its weapon may be out of sight.
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Undid a change to Fatebringer')).toBeVisible()
})

test('holding a perk explains it without picking it', async ({ page }, { project }) => {
  test.skip(project.name === 'desktop', 'A mouse shows it on its own')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  const osmosis = perk(page, 'Trait 1', 'Osmosis')
  // Nothing may cover it, such as the bar at the end of the screen or the change of the page.
  const center = () =>
    osmosis.evaluate((button) => {
      button.scrollIntoView({ block: 'center' })
      const box = button.getBoundingClientRect()
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      return button.contains(document.elementFromPoint(point.x, point.y)) ? point : undefined
    })
  await expect.poll(center).toBeDefined()
  const touch = await page.context().newCDPSession(page)
  const touchPoints = [(await center())!]
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
  const sheet = page.getByRole('dialog', { name: 'About this perk' })
  await expect(sheet).toContainText('Osmosis')
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  // Letting go neither picks the perk nor closes the sheet.
  await page.waitForTimeout(500)
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: 'Add to roll' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(osmosis).toHaveAttribute('aria-pressed', 'true')
  await osmosis.tap()
  await expect(osmosis).toHaveAttribute('aria-pressed', 'false')
})

test('the focus stays with the rolls', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'Phones have no keyboard')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await page.keyboard.press('Tab')
  for (const [index, name] of ['Osmosis', 'Keep Away'].entries()) {
    if (index > 0) await page.getByRole('button', { name: 'Add roll' }).click()
    await pick(page, 'Trait 1', name)
  }
  await page.getByRole('button', { name: /^Roll 1, good/ }).focus()
  await page.keyboard.press('Enter')
  const isInside = (index: number) =>
    rolls(page)
      .nth(index)
      .evaluate((card) => card.contains(document.activeElement))
  await expect.poll(() => isInside(0)).toBe(true)
  await page.getByRole('button', { name: 'Actions for roll 1' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await expect(rolls(page)).toHaveCount(1)
  await expect.poll(() => isInside(0)).toBe(true)
})
