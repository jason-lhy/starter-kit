import { expect, OWNER, test } from './app'

const ANA = 'ana@example.com'

test('A private space does not exist for somebody who is not in it', async ({ app }) => {
  const owner = await app.signIn(OWNER)
  const ana = await app.join(owner, ANA)
  await app.createPrivateSpace(owner, 'Salaries')
  await ana.reload()
  await expect(ana.getByRole('link', { name: 'General' })).toBeVisible()
  await expect(ana.getByRole('link', { name: 'Salaries' })).toBeHidden()
  await ana.goto(owner.url())
  await expect(ana.getByText('This page does not exist, or you cannot see it')).toBeVisible()
})

test('A viewer sees the space and its members, and cannot change them', async ({ app }) => {
  const { viewer } = await app.openPrivateSpaceWithViewer(ANA)
  await viewer.reload()
  await viewer.getByRole('link', { name: 'Salaries' }).click()
  await expect(viewer.getByRole('heading', { name: 'Salaries' })).toBeVisible()
  await viewer.getByRole('link', { name: 'Settings' }).click()
  await expect(viewer.getByText('Viewer')).toBeVisible()
  await expect(viewer.getByRole('button', { name: 'Add member' })).toBeHidden()
})

test('Somebody who is removed from a private space cannot open it any more', async ({ app }) => {
  const { owner, viewer } = await app.openPrivateSpaceWithViewer(ANA)
  await viewer.goto(owner.url())
  await expect(viewer.getByRole('heading', { name: 'Salaries' })).toBeVisible()
  await app.removeMember(owner, ANA)
  await viewer.reload()
  await expect(viewer.getByText('This page does not exist, or you cannot see it')).toBeVisible()
})
