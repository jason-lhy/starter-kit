import { expect, expectUsable, LOOKS, OWNER, test } from './app'

for (const { name, options } of LOOKS) {
  test(`every page of the kit can be used by everybody: ${name}`, async ({ app }) => {
    const visitor = await app.openPage(options)
    await visitor.goto('/')
    await expect(visitor.getByRole('button', { name: 'Sign in' })).toBeVisible()
    await expectUsable(visitor)

    const page = await app.signIn(OWNER, options)
    await page.goto('/people')
    await expect(page.getByRole('list', { name: 'People' })).toBeVisible()
    await expectUsable(page)
    await page.getByRole('button', { name: 'Invite somebody' }).click()
    await expectUsable(page)
    await page.goto('/spaces/space_general/settings')
    await expect(page.getByLabel('Name')).toBeVisible()
    await expectUsable(page)
    await page.goto('/spaces/unknown')
    await expect(page.getByRole('heading', { name: 'Nothing here' })).toBeVisible()
    await expectUsable(page)
  })

  test(`the parts of the app look as approved: ${name}`, async ({ app }) => {
    const page = await app.openPage({ ...options, reducedMotion: 'reduce' })
    await page.goto('/gallery')
    await expect(page.getByRole('heading', { name: 'Dialogs' })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect(page).toHaveScreenshot(`gallery-${name}.png`, { fullPage: true })
    await page.getByRole('button', { name: 'Open dialog' }).click()
    await expect(page).toHaveScreenshot(`dialog-${name}.png`)
  })
}
