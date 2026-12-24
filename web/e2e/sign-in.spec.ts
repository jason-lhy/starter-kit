import { expect, OWNER, test } from './app'

test('somebody without an invitation is told what to do', async ({ app }) => {
  const page = await app.openPage()
  await page.goto('/people')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByLabel('Email').fill('stranger@example.com')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toContainText('This account has no invitation')
})

test('signing out ends the visit', async ({ app }) => {
  const page = await app.signIn(OWNER)
  await page.getByRole('button', { name: 'Your settings' }).click()
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})
