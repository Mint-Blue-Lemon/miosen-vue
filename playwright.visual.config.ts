import { defineConfig } from '@playwright/test'
import core from './playwright.config'

if (process.env.CORE_E2E_VISUAL_DATA !== 'true') {
  throw new Error('Visual checks create test records. Set CORE_E2E_VISUAL_DATA=true only for a disposable installation')
}

export default defineConfig({
  ...core,
  testIgnore: [],
  testMatch: '**/visual.spec.ts',
  outputDir: 'test-results/visual-live',
  use: { ...core.use, actionTimeout: 10_000, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
})
