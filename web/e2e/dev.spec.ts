import type { BrowserContextOptions } from '@playwright/test'
import { createServer } from 'vite'
import { type App, expect, LOOKS, test } from './app'

async function coloursOfGallery(app: App, address: string, look: BrowserContextOptions): Promise<string[]> {
  const page = await app.openPage({ ...look, baseURL: address, reducedMotion: 'reduce' })
  await page.goto('/gallery')
  await page.getByRole('button', { name: 'Open dialog' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  return page.locator('body, body :not(script)').evaluateAll((elements) =>
    elements.map((element) => {
      const { color, backgroundColor, borderTopColor, boxShadow } = getComputedStyle(element)
      const name = `${element.tagName} "${element.textContent?.slice(0, 30)}"`
      return `${name}: text ${color}, background ${backgroundColor}, line ${borderTopColor}, shadow ${boxShadow}`
    }),
  )
}

test('the app has the same colours in make dev as when it is finished', async ({ app }, testInfo) => {
  const dev = await createServer({
    root: new URL('..', import.meta.url).pathname,
    cacheDir: testInfo.outputPath('vite'),
    logLevel: 'error',
    server: { port: 0, strictPort: false, watch: null, proxy: { '/api': app.address, '/auth': app.address } },
  })
  try {
    await dev.listen()
    const devAddress = dev.resolvedUrls?.local[0] ?? ''
    for (const { options } of LOOKS) {
      const finished = await coloursOfGallery(app, app.address, options)
      expect(await coloursOfGallery(app, devAddress, options)).toEqual(finished)
    }
  } finally {
    await dev.close()
  }
})
