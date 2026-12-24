import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e/results',
  snapshotPathTemplate: 'e2e/pictures/{platform}/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  workers: 3,
  reporter: [['list']],
  expect: { toHaveScreenshot: { threshold: 0.005, maxDiffPixels: 50 } },
  use: { trace: 'retain-on-failure', locale: 'en-GB', timezoneId: 'UTC' },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        launchOptions: { args: ['--font-render-hinting=none'] },
      },
    },
  ],
})
