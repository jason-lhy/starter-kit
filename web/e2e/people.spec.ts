import { expect, OWNER, test } from './app'

test('a suspended person is out with their next click', async ({ app }) => {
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
