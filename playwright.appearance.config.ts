import { defineConfig } from '@playwright/test'

// 外观验收使用隔离数据，不连接后端，也不复用正在运行的业务站点。
export default defineConfig({
  testDir: './visual',
  outputDir: './test-results/appearance',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:28740', browserName: 'chromium', trace: 'retain-on-failure', actionTimeout: 15_000 },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'narrow', use: { viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 28740',
    url: 'http://127.0.0.1:28740',
    reuseExistingServer: false,
    env: { VITE_DISABLE_API_PROXY: 'true' },
    timeout: 60_000,
  },
})
