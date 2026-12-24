import type { BrowserContextOptions, Page } from '@playwright/test'
import { expect, expectUsable, LOOKS, OWNER, test, type App } from './app'

const NOTES = '/spaces/space_general/notes'

async function openNotes(app: App, options?: BrowserContextOptions): Promise<Page> {
  const page = await app.signIn(OWNER, options)
  await page.goto(NOTES)
  return page
}

async function writeNote(page: Page, title: string): Promise<void> {
  await page.getByRole('button', { name: 'New note' }).click()
  await page.getByLabel('Title').fill(title)
  await page.getByRole('button', { name: 'Create note' }).click()
  await expect(page.getByRole('link', { name: title })).toBeVisible()
}

async function readNote(page: Page, title: string): Promise<void> {
  await page.getByRole('link', { name: title }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
}

async function editNote(page: Page, title: string): Promise<void> {
  await page.goto(NOTES)
  await readNote(page, title)
  await page.getByRole('button', { name: 'Edit' }).click()
}

test('Somebody writes a note, changes it and deletes it', async ({ app }) => {
  const page = await openNotes(app)
  await expect(page.getByText('No notes yet')).toBeVisible()

  await page.getByRole('button', { name: 'New note' }).click()
  await page.getByLabel('Title').fill('Opening hours')
  await page.getByLabel('Text').fill('Monday 9 to 5\nTuesday closed')
  await page.getByRole('button', { name: 'Create note' }).click()
  await page.getByRole('link', { name: 'Opening hours' }).click()
  await expect(page.getByText('Monday 9 to 5 Tuesday closed')).toBeVisible()

  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Text').fill('Always open')
  await page.getByRole('button', { name: 'Save note' }).click()
  await expect(page.getByText('Always open')).toBeVisible()

  await page.getByRole('button', { name: 'More for this note' }).click()
  await page.getByRole('menuitem', { name: 'Delete note' }).click()
  await page.getByRole('button', { name: 'Delete note' }).click()
  await expect(page.getByText('No notes yet')).toBeVisible()
})

test('The second of two people sees what the first one changed before replacing it', async ({ app }) => {
  const owner = await openNotes(app)
  await writeNote(owner, 'Price list')
  const ana = await app.join(owner, 'ana@example.com')
  await editNote(owner, 'Price list')
  await editNote(ana, 'Price list')

  await ana.getByLabel('Text').fill('Coffee 3 euro')
  await ana.getByRole('button', { name: 'Save note' }).click()
  await expect(ana.getByText('Coffee 3 euro')).toBeVisible()

  await owner.getByLabel('Text').fill('Tea 2 euro')
  await owner.getByRole('button', { name: 'Save note' }).click()
  await expect(owner.getByRole('heading', { name: 'Ana changed this note meanwhile' })).toBeVisible()
  await expect(owner.getByText('Coffee 3 euro')).toBeVisible()
  await expect(owner.getByLabel('Text')).toHaveValue('Tea 2 euro')

  await owner.getByRole('button', { name: 'Save note' }).click()
  await expect(owner.getByRole('button', { name: 'Edit' })).toBeVisible()
  await expect(owner.getByText('Tea 2 euro')).toBeVisible()
})

test('Somebody who is removed from a private space cannot open its notes any more', async ({ app }) => {
  const { owner, viewer } = await app.openPrivateSpaceWithViewer('ana@example.com')
  await owner.getByRole('link', { name: 'Notes' }).click()
  await writeNote(owner, 'Raises in May')
  await viewer.goto(owner.url())
  await readNote(viewer, 'Raises in May')

  await app.removeMember(owner, 'ana@example.com')
  await viewer.reload()
  await expect(viewer.getByText('This page does not exist, or you cannot see it')).toBeVisible()
  await expect(viewer.getByText('Raises in May')).toBeHidden()
})

test('a list that cannot be loaded says so and offers another try', async ({ app }) => {
  const page = await openNotes(app)
  await page.route('**/api/spaces/*/notes', (route) => route.abort())
  await page.reload()
  await expect(page.getByText('This could not be loaded.')).toBeVisible()
  await expect(page.getByText('No notes yet')).toBeHidden()
  await page.unroute('**/api/spaces/*/notes')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('No notes yet')).toBeVisible()
})

test('pressing twice on a slow connection makes one note', async ({ app }) => {
  const page = await openNotes(app)
  let sent = 0
  await page.route('**/api/spaces/*/notes', async (route) => {
    if (route.request().method() === 'POST') sent += 1
    await route.continue()
  })
  await page.getByRole('button', { name: 'New note' }).click()
  await page.getByLabel('Title').fill('Once')
  await page.getByRole('button', { name: 'Create note' }).dblclick()
  await expect(page.getByRole('list', { name: 'Notes' }).getByRole('listitem')).toHaveCount(1)
  expect(sent).toBe(1)
})

for (const { name, options } of LOOKS) {
  test(`every page of notes can be used by everybody: ${name}`, async ({ app }) => {
    const page = await openNotes(app, options)
    await expect(page.getByText('No notes yet')).toBeVisible()
    await expectUsable(page)
    await page.getByRole('button', { name: 'New note' }).click()
    await expectUsable(page)
    await page.getByLabel('Title').fill('Price list')
    await page.getByRole('button', { name: 'Create note' }).click()
    await page.getByRole('link', { name: 'Price list' }).click()
    await expect(page.getByRole('heading', { name: 'Price list' })).toBeVisible()
    await expectUsable(page)
    await page.getByRole('button', { name: 'More for this note' }).click()
    await expectUsable(page)
  })
}
