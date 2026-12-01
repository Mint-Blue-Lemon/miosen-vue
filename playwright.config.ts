import { defineConfig } from '@playwright/test'

const target = new URL(process.env.CORE_E2E_URL ?? 'http://127.0.0.1:5186')
if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)) {
  throw new Error('Core smoke tests require a loopback URL and a disposable test database')
}

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  workers: 1,
  use: { baseURL: target.origin, browserName: 'chromium' },
})
