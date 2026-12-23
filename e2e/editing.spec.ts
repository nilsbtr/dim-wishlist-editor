import { expect, test } from '@playwright/test'

import {
  createList,
  crumb,
  dock,
  exportList,
  hideRolls,
  openWeapon,
  perk,
  pick,
  rolls,
  statOf,
  showDetails,
  showRolls,
  showTab,
  stored,
  weaponLink,
} from './steps.ts'

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
})

test('the roll of the example can be kept', async ({ page }) => {
  await page.goto('/')
  await perk(page, 'Trait 1', 'Osmosis').click()
  await page.getByRole('button', { name: 'Keep this roll' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fatebringer')
  await showRolls(page)
  await expect(rolls(page)).toHaveCount(1)
  await expect(rolls(page)).toContainText('Firefly')
  await expect(page.getByText('Fatebringer is in “My wishlist”')).toBeVisible()

  // The second time there is a choice, and nothing is added twice.
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'View wishlists' })).toBeVisible()
  const keep = page.getByRole('button', { name: 'Keep this roll' })
  await keep.click()
  await page.getByRole('menuitem', { name: 'My wishlist' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fatebringer')
  await showRolls(page)
  await expect(rolls(page)).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Roll 1, good/ })).toBeVisible()
  await page.goto('/')
  await keep.click()
  await page.getByRole('menuitem', { name: 'My wishlist' }).click()
  await expect(page.getByText('“My wishlist” already has this roll')).toBeVisible()
  await showRolls(page)
  await expect(rolls(page)).toHaveCount(2)
})

test('one weapon leads to the next in the order of the table', async ({ page }, { project }) => {
  await createList(page, 'My wishlist')
  await page.getByRole('searchbox').fill('fatebringer')
  const links = page.getByRole('table', { name: 'Weapons' }).getByRole('link')
  await expect(links.first()).toContainText('Fatebringer')
  await expect(links.filter({ hasNotText: 'Fatebringer' })).toHaveCount(0)
  const count = await links.count()
  const addresses = await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))
  await links.first().click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fatebringer')

  const path = (index: number) => new RegExp(`${addresses[index]?.split('?')[0]}(\\?|$)`)
  await showDetails(page)
  const stepper = page.getByRole('group', { name: 'Weapons of the table' })
  await expect(stepper).toContainText(`1 of ${count}`)
  await expect(stepper.getByRole('button', { name: 'Previous weapon' })).toBeDisabled()
  await stepper.getByRole('button', { name: 'Next weapon' }).click()
  await expect(page).toHaveURL(path(1))
  if (project.name === 'desktop') {
    await page.keyboard.press('j')
    await expect(page).toHaveURL(path(2))
    await expect(stepper).toContainText(`3 of ${count}`)
    await page.keyboard.press('k')
    await expect(page).toHaveURL(path(1))
  }
  // Steps are no pages of their own, so one step back is the table again.
  await page.goBack()
  await expect(links).toHaveCount(count)
})

test('a search for perks tells rolls from possibilities', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await showRolls(page)
  await page.getByRole('button', { name: 'Add roll' }).click()
  await pick(page, 'Trait 2', 'Firefly')
  await expect
    .poll(() => stored(page), 'both rolls are saved')
    .toMatchObject({ sheets: [{ rolls: [{}, {}] }] })
  await page.goto(`${new URL(page.url()).pathname.replace(/\/weapons.*/, '')}?mine=true&q=firefly`)

  const table = page.getByRole('table', { name: 'Weapons' })
  const scope = (name: RegExp) => page.getByRole('button', { name })
  await expect(scope(/^Can have it 1/)).toHaveAttribute('aria-pressed', 'true')
  await scope(/^Picked in a roll 1/).click()
  await expect(table.getByRole('link')).toHaveCount(1)
  // It leads to the roll that has the perk, not to the first one.
  await table.getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fatebringer')
  await showRolls(page)
  await expect(page.getByRole('button', { name: /^Roll 1, good.+Osmosis/ })).toBeVisible()
  await expect(rolls(page).nth(1)).toContainText('Firefly')

  await page.goto(`${new URL(page.url()).pathname.replace(/\/weapons.*/, '')}?mine=true&q=frenzy`)
  await expect(scope(/^Can have it 1/)).toBeVisible()
  await expect(weaponLink(page, 'Fatebringer')).toHaveCount(1)
  await scope(/^Picked in a roll 0/).click()
  await expect(weaponLink(page, 'Fatebringer')).toHaveCount(0)
})

test('a slip in the search is corrected and said', async ({ page }) => {
  await createList(page, 'My wishlist')
  await page.getByRole('searchbox').fill('fatebrnger')
  await expect(page.getByText('Nothing for “fatebrnger”. Showing “fatebringer”.')).toBeVisible()
  await expect(weaponLink(page, 'Fatebringer').first()).toBeVisible()
  await page.getByRole('searchbox').fill('vog hc')
  await expect(page.getByText('Nothing for')).toHaveCount(0)
  await expect(weaponLink(page, 'Fatebringer').first()).toBeVisible()
})

test('a roll without perks is announced before the export', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await pick(page, 'Trait 1', 'Osmosis')
  if (await dock(page).isVisible()) {
    await expect(dock(page)).toContainText('Marks every copy as good')
    await expect(page.locator('[data-toast]')).toBeVisible()
  }
  await showRolls(page)
  await expect(rolls(page).getByText(/Without a perk, DIM marks every copy/)).toBeVisible()
  await hideRolls(page)

  await page.getByRole('button', { name: 'Export' }).click()
  await expect(page.getByRole('dialog', { name: /^Export/ })).toContainText(
    '1 roll has no perks and marks every copy',
  )
  await page.getByRole('link', { name: 'Show 1 weapon' }).click()
  await expect(page).toHaveURL(/roll=.*any/)
  await expect(weaponLink(page, 'Fatebringer')).toHaveCount(1)
})

test('keys judge the open roll and lead to its notes', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'Phones have no keyboard')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  const verdict = (name: string) => rolls(page).getByRole('button', { name, exact: true })
  await page.keyboard.press('x')
  await expect(verdict('Trash')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('g')
  await expect(verdict('Good')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('e')
  // In the notes the same keys are letters again.
  await page.keyboard.type('gxe')
  await expect(rolls(page).getByRole('textbox', { name: 'Notes' })).toHaveValue('gxe')
  await expect(verdict('Good')).toHaveAttribute('aria-pressed', 'true')
})

test('all rolls can be deleted at once and brought back', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  for (const name of ['Osmosis', 'Keep Away']) {
    await pick(page, 'Trait 1', name)
    await showRolls(page)
    if (name === 'Osmosis') await page.getByRole('button', { name: 'Add roll' }).click()
  }
  await page.getByRole('button', { name: 'Actions for roll 1' }).click()
  await page.getByRole('menuitem', { name: 'Delete all 2 rolls' }).click()
  await expect(rolls(page)).toHaveCount(0)
  await expect(page.getByText('No rolls left').filter({ visible: true })).toBeVisible()
  await page.locator('[data-toast]').getByRole('button', { name: 'Undo' }).click()
  await expect(rolls(page)).toHaveCount(2)
})

test('the key for a test drop works wherever the result is', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  const result = /Thumbs-up from roll 1|DIM leaves it unmarked/
  const drawer = page.getByRole('dialog', { name: 'Rolls' })
  await page.keyboard.press('t')
  await expect(drawer).toContainText(result)
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)

  // Tablets have room for it below the perks.
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.keyboard.press('t')
  await expect(page.getByRole('region', { name: 'Stats and test' })).toContainText(result)
  await expect(page.getByRole('button', { name: 'Drop again' })).toBeInViewport()
  await expect(drawer).toHaveCount(0)
})

test('all perks of a weapon are in view, and no column is larger than another', async ({ page }, {
  project,
}) => {
  test.skip(project.name === 'phone', 'The whole page scrolls there')
  await page.setViewportSize({ width: 1280, height: 720 })
  // Has as many perks as a column ever gets.
  await openWeapon(page, 'Avalanche machine gun', 'Avalanche')
  const look = () =>
    page.locator('[data-board]').evaluate((board) => {
      const list = board.closest('[data-scroller]')!
      const rows = [...board.querySelectorAll('.perk-row')].map((row) => row.clientHeight)
      const widths = [...board.querySelectorAll('[data-column]')].map((column) =>
        Math.round(column.getBoundingClientRect().width),
      )
      return {
        hidden: list.scrollHeight - list.clientHeight,
        lowest: Math.min(...rows),
        heights: new Set(rows).size,
        widths: new Set(widths).size,
      }
    })
  await expect.poll(look).toMatchObject({ hidden: 0, heights: 1, widths: 1 })
  expect((await look()).lowest).toBeGreaterThanOrEqual(31)
  // With more room they grow.
  await page.setViewportSize({ width: 1600, height: 1000 })
  await expect.poll(async () => (await look()).lowest).toBeGreaterThan(40)
  expect(await look()).toMatchObject({ hidden: 0, heights: 1, widths: 1 })
})

test('a click adds a choice, and with Shift it replaces the others', async ({ page }, {
  project,
}) => {
  test.skip(project.name === 'phone', 'Needs a mouse and a keyboard')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  const [first, second, third] = ['Arrowhead Brake', 'Smallbore', 'Full Bore'].map((name) =>
    perk(page, 'Barrel', name),
  )
  await first!.click()
  await second!.hover()
  const stats = page.getByRole('region', { name: 'Stats and test' })
  await expect(stats).toContainText('Smallbore as choice 2')
  await expect(stats).toContainText('vs Arrowhead Brake')
  await page.keyboard.down('Shift')
  await expect(stats).toContainText('Smallbore as the only choice')
  await page.keyboard.up('Shift')
  await second!.click()
  await expect(first!).toHaveAttribute('aria-pressed', 'true')
  await expect(second!).toHaveAttribute('aria-pressed', 'true')

  await third!.click({ modifiers: ['Shift'] })
  await expect(
    page.getByRole('group', { name: 'Barrel' }).locator('[aria-pressed=true]'),
  ).toHaveCount(1)
  await expect(third!).toHaveAttribute('aria-pressed', 'true')
  // One step brings both back.
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(first!).toHaveAttribute('data-lit', 'first')
  await expect(second!).toHaveAttribute('data-lit', 'other')

  await first!.focus()
  await page.keyboard.press('Shift+Space')
  await expect(first!).toHaveAttribute('aria-pressed', 'true')
  await expect(second!).toHaveAttribute('aria-pressed', 'false')
})

test('stats and texts can be those of enhanced perks', async ({ page }, { project }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Barrel', 'Arrowhead Brake')
  const payload = perk(page, 'Trait 1', 'Explosive Payload')
  const news = page.getByText('Improves reload.')
  if (project.name === 'desktop') {
    // Both versions are explained, and what is new stands out.
    await payload.hover()
    await expect(page.getByText('Projectiles create an area-of-effect')).toHaveCount(2)
    await expect(news).toHaveText('Improves reload.')
  }
  await payload.click()

  await showRolls(page)
  await showTab(page, 'Stats and test')
  const [handling, reload] = [await statOf(page, 'Handling'), await statOf(page, 'Reload Speed')]
  const enhanced = page.getByRole('button', { name: 'Enhanced perks' }).filter({ visible: true })
  await enhanced.click()
  await expect(enhanced).toHaveAttribute('aria-pressed', 'true')
  expect(await statOf(page, 'Handling')).toBe(handling + 2)
  expect(await statOf(page, 'Reload Speed')).toBe(reload + 5)
  await hideRolls(page)

  // DIM treats both as the same perk, so the wishlist stays as it is.
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  expect(await exportList(page)).toContain('perks=839105230,3038247973')

  // The choice is for every weapon and stays.
  await page.reload()
  if (project.name === 'desktop') {
    await payload.hover()
    await expect(page.getByText('Projectiles create an area-of-effect')).toHaveCount(1)
    await expect(news).toBeVisible()
    await page.keyboard.press('h')
    await expect(page.getByText('Projectiles create an area-of-effect')).toHaveCount(2)
  }
})

test('the buttons beside the stats share their lines', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'Two of them are next to each other there')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  const middles = (part: string) =>
    Promise.all(
      [/^Test a drop/, /^Enhanced perks/, /^Masterwork/].map(async (name) => {
        const box = await page.getByRole('button', { name }).locator(part).first().boundingBox()
        return Math.round(box!.x + box!.width / 2)
      }),
    )
  expect(new Set(await middles('svg')).size, 'icons').toBe(1)
  expect(new Set(await middles('kbd')).size, 'keys').toBe(1)
})

test('weapons without upgrades offer no enhanced perks', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'The stats are in a drawer there')
  await openWeapon(page, 'Hawkmoon', 'Hawkmoon')
  await expect(page.getByRole('button', { name: 'Test a drop' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Enhanced perks' })).toHaveCount(0)
})

test('stats can count a masterwork', async ({ page }, { project }) => {
  await openWeapon(page, 'The Martlet', 'The Martlet')
  const showStats = async () => {
    await showRolls(page)
    await showTab(page, 'Stats and test')
  }
  await showStats()
  const [range, stability] = [await statOf(page, 'Range'), await statOf(page, 'Stability')]
  const button = page.getByRole('button', { name: 'Masterwork' }).filter({ visible: true })
  const option = (name: string) => page.getByRole('menuitemradio', { name })
  if (project.name === 'desktop') {
    // The stats show what an option does before it is chosen.
    await page.keyboard.press('m')
    await option('Range').hover()
    await expect.poll(() => statOf(page, 'Range')).toBe(range + 15)
    await page.keyboard.press('Escape')
    await expect.poll(() => statOf(page, 'Range')).toBe(range)
  }
  await button.click()
  await expect(option('None')).toBeChecked()
  await expect(page.getByText('Other stats get +5.')).toBeVisible()
  await option('Range').click()
  await expect.poll(() => statOf(page, 'Range')).toBe(range + 15)
  expect(await statOf(page, 'Stability')).toBe(stability + 5)
  await expect(button).toHaveAccessibleName(/^Masterwork: Range/)
  await hideRolls(page)
  // The wishlist does not know about it.
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()

  // The choice is for every weapon and stays.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('The Martlet')
  await showStats()
  await expect(button).toHaveAccessibleName(/^Masterwork: Range/)
  await button.click()
  await option('None').click()
  await expect.poll(() => statOf(page, 'Range')).toBe(range)
})

test('an Exotic has its catalyst instead of a masterwork', async ({ page }) => {
  await openWeapon(page, 'Prometheus Lens', 'Prometheus Lens')
  await showRolls(page)
  await showTab(page, 'Stats and test')
  const [range, stability] = [await statOf(page, 'Range'), await statOf(page, 'Stability')]
  await expect(page.getByRole('button', { name: 'Masterwork' })).toHaveCount(0)
  const catalyst = page.getByRole('button', { name: 'Catalyst' }).filter({ visible: true })
  await catalyst.click()
  await expect(catalyst).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => statOf(page, 'Stability')).toBe(stability + 20)
  expect(await statOf(page, 'Range')).toBe(range)
})

test('what decided about a test drop is not cut off', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'The rolls are in a drawer there')
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await page.keyboard.press('t')
  const stats = page.getByRole('region', { name: 'Stats and test' })
  await expect(stats).toContainText(/Thumbs-up|DIM leaves it unmarked/)
  if (await stats.getByText('DIM leaves it unmarked').isVisible())
    await stats.getByRole('button', { name: 'Drop one that fits' }).click()
  const tag = rolls(page).getByText('Decides')
  await expect(tag).toBeVisible()
  const room = await tag.evaluate((text) => {
    const list = text.closest('[data-scroller]')!
    return text.parentElement!.getBoundingClientRect().top - list.getBoundingClientRect().top
  })
  expect(room).toBeGreaterThanOrEqual(0)
})

test('the shape of a roll stands for it in the table and on the card', async ({ page }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await pick(page, 'Trait 2', 'Firefly')
  await expect.poll(async () => JSON.stringify(await stored(page))).toContain('perks')
  await page.goto('/lists')
  const card = page.getByRole('article')
  await expect(card.locator('svg[data-verdict=good] circle')).toHaveCount(2)
})

test('an outdated way back never replaces a newer choice', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await pick(page, 'Trait 1', 'Osmosis')
  const note = page.locator('[data-toast]')
  await expect(note).toContainText('Roll 1 now marks every copy as good')
  await pick(page, 'Trait 1', 'Keep Away')
  await expect(note).toHaveCount(0)
  await expect(perk(page, 'Trait 1', 'Keep Away')).toHaveAttribute('aria-pressed', 'true')
  await expect(perk(page, 'Trait 1', 'Osmosis')).toHaveAttribute('aria-pressed', 'false')
})

test('the key for notes works where they are in a drawer, and Escape leaves them', async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await page.keyboard.press('e')
  const notes = rolls(page).getByRole('textbox', { name: 'Notes' })
  await expect(notes).toBeFocused()
  await page.keyboard.type('Fun')
  await page.keyboard.press('Escape')
  await expect(notes).not.toBeFocused()
  await expect(notes).toHaveValue('Fun')
  await expect(notes).toBeVisible()
})

test('a roll with only an unknown perk never turns into one for every copy', async ({ page }) => {
  await page.goto('/lists')
  await page.getByRole('button', { name: 'Import' }).first().click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'odd.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('dimwishlist:item=4184168210&perks=9999999'),
  })
  await expect(page.getByText(/1 roll with a perk the weapon does not have/)).toBeVisible()
  await page.getByRole('button', { name: 'Add wishlist' }).click()
  await expect(page.getByRole('table', { name: 'Weapons' })).toContainText('Unknown perks')
  await weaponLink(page, 'Fatebringer')
    .or(weaponLink(page, 'Fatebringer (Timelost)'))
    .first()
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Fatebringer')
  await showRolls(page)
  await expect(rolls(page)).toContainText('so the roll never matches')
  await expect(page.getByText(/DIM marks every copy/)).toHaveCount(0)
  await rolls(page).getByRole('button', { name: 'Delete roll' }).click()
  await expect(rolls(page)).toHaveCount(0)
})

test('two tabs change the same roll, and each takes back only its own changes', async ({
  page,
  context,
}) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await expect.poll(async () => JSON.stringify(await stored(page))).toContain('perks')
  const other = await context.newPage()
  await other.goto(page.url())
  const isPicked = async (tab: typeof page, name: string, picked: boolean) =>
    expect(perk(tab, 'Trait 2', name)).toHaveAttribute('aria-pressed', String(picked))
  await expect(perk(other, 'Trait 1', 'Osmosis')).toHaveAttribute('aria-pressed', 'true')

  await pick(page, 'Trait 2', 'Firefly')
  await isPicked(other, 'Firefly', true)
  await pick(other, 'Barrel', 'Smallbore')
  await expect(perk(page, 'Barrel', 'Smallbore')).toHaveAttribute('aria-pressed', 'true')

  // The history of the first tab is still there, and knows nothing about the other one.
  await page.getByRole('button', { name: 'Undo' }).click()
  await isPicked(page, 'Firefly', false)
  await isPicked(other, 'Firefly', false)
  await expect(perk(other, 'Barrel', 'Smallbore')).toHaveAttribute('aria-pressed', 'true')
  await other.getByRole('button', { name: 'Undo' }).click()
  await expect(perk(page, 'Barrel', 'Smallbore')).toHaveAttribute('aria-pressed', 'false')
  await expect(perk(page, 'Trait 1', 'Osmosis')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Redo' }).click()
  await isPicked(other, 'Firefly', true)
})

test('undo keeps a roll that another tab has worked on', async ({ page, context }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await expect.poll(async () => JSON.stringify(await stored(page))).toContain('perks')
  const other = await context.newPage()
  await other.goto(page.url())
  await pick(other, 'Trait 2', 'Firefly')
  await expect(perk(page, 'Trait 2', 'Firefly')).toHaveAttribute('aria-pressed', 'true')

  // The first tab made the roll, but by now there is more in it.
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await expect(perk(page, 'Trait 1', 'Osmosis')).toHaveAttribute('aria-pressed', 'true')
  await expect(perk(other, 'Trait 2', 'Firefly')).toHaveAttribute('aria-pressed', 'true')
})

test('redo only repeats what was undone', async ({ page, context }) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 2', 'Firefly')
  const { pathname } = new URL(page.url())
  await showDetails(page)
  await page.getByRole('button', { name: '3 other versions' }).click()
  await page.getByRole('button', { name: 'Copy 1 roll to all 3' }).click()
  const weapons = async () => {
    const { sheets } = (await stored(page)) as { sheets: { weapon: number }[] }
    return sheets.map(({ weapon }) => weapon)
  }
  await expect.poll(async () => (await weapons()).length).toBe(4)
  const copy = (await weapons()).find((weapon) => !pathname.endsWith(`/${weapon}`))!

  // Another tab deletes one of the copies.
  const other = await context.newPage()
  await other.goto(pathname.replace(/\d+$/, String(copy)))
  await expect(perk(other, 'Trait 2', 'Firefly')).toHaveAttribute('aria-pressed', 'true')
  await showRolls(other)
  await other.getByRole('button', { name: 'Actions for roll 1' }).click()
  await other.getByRole('menuitem', { name: 'Delete', exact: true }).click()
  await expect(page.getByText(/, has 1 roll$/)).toHaveCount(2)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => (await weapons()).length).toBe(1)
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect.poll(async () => (await weapons()).length).toBeGreaterThan(1)
  const again = await weapons()
  expect(again).toHaveLength(3)
  expect(again).not.toContain(copy)
})

test('bringing a wishlist back keeps what another tab did in between', async ({
  page,
  context,
}) => {
  await openWeapon(page, 'Fatebringer', 'Fatebringer')
  await pick(page, 'Trait 1', 'Osmosis')
  await expect.poll(async () => JSON.stringify(await stored(page))).toContain('perks')
  const other = await context.newPage()
  await other.goto(page.url())
  await expect(perk(other, 'Trait 1', 'Osmosis')).toHaveAttribute('aria-pressed', 'true')

  await crumb(page, 'My wishlist').click()
  await crumb(page, 'Wishlists').click()
  await page.getByRole('button', { name: 'Actions for My wishlist' }).click()
  await page.getByRole('menuitem', { name: 'Delete', exact: true }).click()
  await page.getByRole('button', { name: 'Delete wishlist' }).click()
  await expect(page.getByRole('article')).toHaveCount(0)
  // An edit elsewhere brings back all of it.
  await pick(other, 'Trait 2', 'Firefly')
  await expect(page.getByRole('article')).toContainText('1 roll on 1 weapon')
  const before = await stored(page)
  await page.locator('[data-toast]').getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('[data-toast]')).toHaveCount(0)
  expect(await stored(page)).toEqual(before)
})
