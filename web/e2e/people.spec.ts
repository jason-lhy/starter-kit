import { expect, OWNER, test } from './app'

test('Somebody without an invitation is told what to do', async ({ app }) => {
  const page = await app.openPage()
  await page.goto('/people')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByLabel('Email').fill('stranger@example.com')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toContainText('This account has no invitation')
})

test('An invited person joins and is in the list', async ({ app }) => {
  const owner = await app.signIn(OWNER)
  const ana = await app.join(owner, 'ana@example.com')
  await ana.getByRole('link', { name: 'People' }).click()
  await expect(ana.getByRole('list', { name: 'People' })).toContainText('Ana')
  await expect(ana.getByRole('button', { name: 'Invite somebody' })).toBeHidden()
})

test('A suspended person is out with their next click', async ({ app }) => {
  const owner = await app.signIn(OWNER)
  const ana = await app.join(owner, 'ana@example.com')
  await owner.reload()
  await owner.getByRole('button', { name: 'Change Ana' }).click()
  await owner.getByRole('menuitem', { name: 'Suspend' }).click()
  await owner.getByRole('button', { name: 'Suspend', exact: true }).click()
  await expect(owner.getByText('Suspended')).toBeVisible()

  await ana.getByRole('link', { name: 'People' }).click()
  await expect(ana.getByRole('button', { name: 'Sign in' })).toBeVisible()
})
