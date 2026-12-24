import { defineConfig } from '@playwright/test'
import type { ProofOptions } from './e2e/app'
import base from './playwright.config'

const PAUSE_BEFORE_EACH_STEP = 200

export default defineConfig<ProofOptions>(base, {
  outputDir: '../proof/files',
  timeout: 120_000,
  reporter: [['list'], ['json', { outputFile: '../proof/report.json' }]],
  projects: base.projects?.map((project) => ({
    ...project,
    use: {
      ...project.use,
      isRecorded: true,
      trace: 'off',
      launchOptions: { ...project.use?.launchOptions, slowMo: PAUSE_BEFORE_EACH_STEP },
    },
  })),
})
