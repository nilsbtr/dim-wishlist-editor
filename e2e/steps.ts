import { readFile } from 'node:fs/promises'

import { expect, type Page } from '@playwright/test'

/** Creates a wishlist through the interface. */
export async function createList(page: Page, name: string) {
  await page.goto('/lists')
  await page.getByRole('button', { name: 'New wishlist' }).first().click()
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('button', { name: 'Create wishlist' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
}

/** Creates a wishlist and opens a weapon by searching for it. */
export async function openWeapon(page: Page, query: string, name: string) {
  await createList(page, 'My wishlist')
  await page.getByRole('searchbox').fill(query)
  await weaponLink(page, name).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(name)
}

export const weaponLink = (page: Page, name: string) =>
  page.getByRole('table', { name: 'Weapons' }).getByRole('link', { name, exact: true })

export const crumb = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name })

/** Small screens keep the rolls in a drawer. */
export const dock = (page: Page) => page.getByRole('button', { name: /Rolls( and stats)?$/ })
export async function showRolls(page: Page) {
  if (await dock(page).isVisible()) await dock(page).click()
}
export async function hideRolls(page: Page) {
  if (await page.getByRole('dialog', { name: 'Rolls' }).isVisible())
    await page.keyboard.press('Escape')
}

/** In the drawer they are behind their own tab, elsewhere they are always there. */
export async function showTab(page: Page, name: string | RegExp) {
  const tab = page.getByRole('dialog', { name: 'Rolls' }).getByRole('button', { name })
  if (await tab.isVisible()) await tab.click()
}

/** Small screens keep the links and the versions of a weapon behind a button. */
export async function showDetails(page: Page) {
  const details = page.getByRole('button', { name: 'Details' })
  if (await details.isVisible()) await details.click()
}

export async function pick(page: Page, column: string, ...names: string[]) {
  await hideRolls(page)
  for (const name of names) await perk(page, column, name).click()
}

export const perk = (page: Page, column: string, name: string) =>
  page.getByRole('group', { name: column, exact: true }).getByRole('button', { name })
/** The number that the open roll makes of a stat. */
export const statOf = (page: Page, name: string) =>
  page
    .locator('dl > div')
    .filter({ hasText: name, visible: true })
    .locator('dd')
    .first()
    .innerText()
    .then(Number)
export const rolls = (page: Page) => page.getByRole('list', { name: 'Rolls' }).getByRole('listitem')
export const choices = (page: Page) => rolls(page).getByRole('button', { name: /choice \d/ })
export const recent = (page: Page) =>
  page.getByRole('navigation', { name: 'Recently edited weapons' }).getByRole('link')

/** What the browser has stored. A test that reloads has to wait for it. */
export const stored = (page: Page) =>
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

export async function exportList(page: Page, format: 'File for DIM' | 'Backup' = 'File for DIM') {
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
