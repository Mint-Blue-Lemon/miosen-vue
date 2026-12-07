import { defineConfig } from '@playwright/test'

const { CORE_E2E_URL, CORE_ADMIN_PASSWORD, CORE_E2E_EXPECT_TENANCY } = process.env
const registration = process.env.CORE_E2E_EXPECT_REGISTRATION ?? 'true'
if (!CORE_E2E_URL || !CORE_ADMIN_PASSWORD?.trim() || !['true', 'false'].includes(CORE_E2E_EXPECT_TENANCY ?? '')) {
  throw new Error('Set CORE_E2E_URL, CORE_ADMIN_PASSWORD and CORE_E2E_EXPECT_TENANCY (true or false) for a disposable installation')
}
if (!['true', 'false'].includes(registration)) {
  throw new Error('CORE_E2E_EXPECT_REGISTRATION must be true or false')
}

const target = new URL(CORE_E2E_URL)
if (!['http:', 'https:'].includes(target.protocol)
  || !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)
  || target.pathname !== '/' || target.search || target.hash || target.username || target.password) {
  throw new Error('CORE_E2E_URL must be a loopback HTTP(S) origin, without a path or credentials')
}

export default defineConfig({
  testDir: './e2e',
  testIgnore: '**/visual.spec.ts',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  workers: 1,
  use: { baseURL: target.origin, browserName: 'chromium' },
})
