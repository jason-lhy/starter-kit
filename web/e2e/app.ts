import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { promisify } from 'node:util'
import { AxeBuilder } from '@axe-core/playwright'
import {
  test as base,
  expect,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
} from '@playwright/test'

const PROGRAM = new URL('../../bin/app', import.meta.url).pathname
export const OWNER = 'owner@example.com'
export const LOOKS = [
  { name: 'light', options: { colorScheme: 'light' as const } },
  { name: 'dark', options: { colorScheme: 'dark' as const } },
  { name: 'phone', options: { colorScheme: 'light' as const, viewport: { width: 390, height: 844 }, hasTouch: true } },
]
const SMALLEST_TOUCH = 44
const WIDEST_PHONE = 768

const run = promisify(execFile)

async function addressOf(server: ChildProcess): Promise<string> {
  if (!server.stderr) throw new Error('The server has no log.')
  for await (const line of createInterface(server.stderr)) {
    const address = /msg="app started" address=(\S+)/.exec(line)?.[1]
    if (address) return `http://${address}`
  }
  throw new Error('The server ended before it started.')
}

export class App {
  readonly address: string
  private readonly browser: Browser
  private readonly problems: string[] = []
  private readonly contexts: BrowserContext[] = []

  constructor(address: string, browser: Browser) {
    this.address = address
    this.browser = browser
  }

  async openPage(options: BrowserContextOptions = {}): Promise<Page> {
    const context = await this.browser.newContext({ baseURL: this.address, ...options })
    this.contexts.push(context)
    const page = await context.newPage()
    page.on('pageerror', (error) => this.problems.push(error.message))
    page.on('response', (response) => {
      if (response.status() >= 500) this.problems.push(`${response.status()} ${response.url()}`)
    })
    page.on('console', (message) => {
      const isRefusedRequest = message.text().startsWith('Failed to load resource')
      if (message.type() === 'error' && !isRefusedRequest) this.problems.push(message.text())
    })
    return page
  }

  async close(): Promise<void> {
    await Promise.all(this.contexts.map((context) => context.close()))
    expect(this.problems).toEqual([])
  }

  async signIn(email: string, options: BrowserContextOptions = {}): Promise<Page> {
    const page = await this.openPage(options)
    await page.goto('/')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Name').fill(nameOf(email))
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page).toHaveURL('/')
    return page
  }

  async join(owner: Page, email: string): Promise<Page> {
    await owner.goto('/people')
    await owner.getByRole('button', { name: 'Invite somebody' }).click()
    await owner.getByLabel('Email').fill(email)
    await owner.getByRole('button', { name: 'Invite', exact: true }).click()
    await expect(owner.getByRole('list', { name: 'Invitations' })).toContainText(email)
    return this.signIn(email)
  }
}

function nameOf(email: string): string {
  const [first = ''] = email.split('@')
  return first.charAt(0).toUpperCase() + first.slice(1)
}

async function expectAccessible(page: Page): Promise<void> {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)))
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ help, nodes }) => `${help}: ${nodes.map((node) => node.html).join(' ')}`)).toEqual([])
}

async function expectTouchable(page: Page): Promise<void> {
  const controls = page.locator('button:visible, a:visible, input:visible, select:visible, textarea:visible')
  const tooSmall = await controls.evaluateAll(
    (found, smallest) =>
      found
        .filter((control) => getComputedStyle(control).display !== 'inline')
        .filter((control) => Math.round(control.getBoundingClientRect().height) < smallest)
        .map((control) => control.outerHTML),
    SMALLEST_TOUCH,
  )
  expect(tooSmall).toEqual([])
}

export async function expectUsable(page: Page): Promise<void> {
  await expectAccessible(page)
  if ((page.viewportSize()?.width ?? 0) < WIDEST_PHONE) await expectTouchable(page)
}

export const test = base.extend<{ app: App }>({
  app: async ({ browser }, use) => {
    const dataDir = await mkdtemp(join(tmpdir(), 'app-e2e-'))
    const env = { ...process.env, APP_DATA_DIR: dataDir, APP_ADDRESS: '127.0.0.1:0', APP_LOCAL_SIGN_IN: 'true' }
    await run(PROGRAM, ['invite-admin', OWNER], { env })
    const server = spawn(PROGRAM, ['serve'], { env, stdio: ['ignore', 'ignore', 'pipe'] })
    try {
      const app = new App(await addressOf(server), browser)
      await use(app)
      await app.close()
    } finally {
      if (server.exitCode === null) {
        server.kill('SIGTERM')
        await once(server, 'exit')
      }
      await rm(dataDir, { recursive: true, force: true })
    }
  },
})

export { expect }
