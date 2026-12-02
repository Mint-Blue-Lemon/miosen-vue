import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext, type APIResponse, type Page } from '@playwright/test'

const adminPassword = process.env.CORE_ADMIN_PASSWORD!
const expectedTenancy = process.env.CORE_E2E_EXPECT_TENANCY === 'true'
const expectedRegistration = process.env.CORE_E2E_EXPECT_REGISTRATION !== 'false'

type LoginConfig = { tenantEnabled: boolean; passwordRegistrationEnabled: boolean; tenantSelfServiceEnabled: boolean }
type Menu = { path?: string; children?: Menu[] }
type UserPage = { records: { username: string }[] }
type Department = { name: string; children?: Department[] }

async function ok<T>(response: APIResponse): Promise<T> {
  expect(response.ok(), `${new URL(response.url()).pathname} returned HTTP ${response.status()}`).toBe(true)
  const body = await response.json() as { code: number; msg?: string; data: T }
  expect(Number(body.code), `${new URL(response.url()).pathname}: ${body.msg ?? 'unexpected response'}`).toBe(200)
  return body.data
}

async function loginConfig(request: APIRequestContext) {
  const config = await ok<LoginConfig>(await request.get('/management/user/login'))
  expect(config.tenantEnabled).toBe(expectedTenancy)
  expect(config.passwordRegistrationEnabled).toBe(expectedRegistration)
  if (expectedTenancy && expectedRegistration) expect(config.tenantSelfServiceEnabled).toBe(true)
  return config
}

async function expectForbidden(response: APIResponse) {
  const code = response.ok() ? Number((await response.json()).code) : response.status()
  expect(code, new URL(response.url()).pathname).toBe(403)
}

async function browserLogin(page: Page, config: LoginConfig) {
  await page.goto('/login')
  if (config.tenantEnabled) await page.getByRole('textbox', { name: '企业编码' }).fill('PLATFORM')
  else await expect(page.getByRole('textbox', { name: '企业编码' })).toHaveCount(0)
  await page.getByRole('textbox', { name: '用户名' }).fill('admin')
  await page.getByLabel('密码', { exact: true }).fill(adminPassword)
  const login = page.waitForResponse(res => res.request().method() === 'POST'
    && new URL(res.url()).pathname === '/management/user/login')
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await ok(await login)
  await expect(page).toHaveURL(/\/home$/)
  await expect(page.getByRole('heading', { name: '管理工作台' })).toBeVisible()
}

async function token(request: APIRequestContext, username: string, password: string, tenantCode?: string) {
  const data = await ok<{ token: string }>(await request.post('/management/user/login', {
    data: { username, password, ...(tenantCode ? { tenantCode } : {}) },
  }))
  expect(Boolean(data.token), 'login should issue a token').toBe(true)
  return { Authorization: `Bearer ${data.token}` }
}

function paths(menus: Menu[]): string[] {
  return menus.flatMap(menu => [...(menu.path ? [menu.path] : []), ...paths(menu.children ?? [])])
}

function departmentNames(departments: Department[]): string[] {
  return departments.flatMap(dept => [dept.name, ...departmentNames(dept.children ?? [])])
}

async function register(request: APIRequestContext, tenantEnabled: boolean) {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 10)
  const username = `member_${suffix}`
  const password = randomUUID()
  const tenantCode = tenantEnabled ? `E2E_${suffix}` : undefined
  const tenantName = `Core smoke organization ${suffix}`
  await ok(await request.post('/management/user/register', {
    data: {
      username, password, nickname: 'Core smoke member', termsAccepted: true,
      ...(tenantCode ? { tenantName, tenantCode } : {}),
    },
  }))
  return { username, tenantName, headers: await token(request, username, password, tenantCode) }
}

test('administrator opens a dynamically mapped management page', async ({ page, request }) => {
  const config = await loginConfig(request)
  await browserLogin(page, config)
  await expect(page.getByRole('link', { name: '用户管理', exact: true }).first()).toBeVisible()
  const response = page.waitForResponse(res => new URL(res.url()).pathname === '/management/user/page')
  await page.getByRole('link', { name: '用户管理', exact: true }).first().click()
  await expect(page).toHaveURL(/\/user$/)
  const users = await (await response).json()
  expect(Number(users.code)).toBe(200)
  await expect(page.getByRole('cell', { name: 'admin', exact: true }).first()).toBeVisible()
  await page.reload()
  await expect(page).toHaveURL(/\/user$/)
  await expect(page.getByRole('cell', { name: 'admin', exact: true }).first()).toBeVisible()
})

test('mobile login and workbench fit the viewport', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await browserLogin(page, await loginConfig(request))
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('anonymous captcha returns an uncached JPEG through the proxy', async ({ request }) => {
  const response = await request.get('/common/image/kaptcha')
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toMatch(/^image\/jpeg/)
  expect(response.headers()['cache-control']).toBe('no-store')
  expect((await response.body()).subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]))
})

test('anonymous access and registration respect the configured boundaries', async ({ request }) => {
  const config = await loginConfig(request)
  expect((await request.get('/management/user/page')).status()).toBe(401)
  if (!config.passwordRegistrationEnabled) {
    await expectForbidden(await request.post('/management/user/register', {
      data: { username: 'registration_probe', nickname: 'Registration probe', password: randomUUID(), termsAccepted: true },
    }))
    return
  }

  const member = await register(request, config.tenantEnabled)
  const { headers } = member
  const menus = await ok<{ menus: Menu[] }>(await request.get('/management/user/getUserMenus', { headers }))
  expect(paths(menus.menus)).toContain('/notification')
  expect(paths(menus.menus)).not.toContain('/tenant-management')
  expect(paths(menus.menus)).not.toContain('/notify-maintenance')
  for (const path of ['/management/tenant/page', '/management/api/page', '/messaging/notify/config/page']) {
    await expectForbidden(await request.get(path, { headers }))
  }
  await ok(await request.get('/messaging/notification/list', { headers }))

  if (config.tenantEnabled) {
    const other = await register(request, true)
    for (const [owner, neighbor] of [[member, other], [other, member]] as const) {
      await ok(await request.get('/management/user/getUserMenus', { headers: owner.headers }))
      const users = await ok<UserPage>(await request.get('/management/user/page', { headers: owner.headers }))
      expect(users.records.map(user => user.username)).toEqual([owner.username])
      const departments = await ok<Department[]>(await request.get('/management/dept/tree', { headers: owner.headers }))
      const names = departmentNames(departments)
      expect(names).toContain(owner.tenantName)
      expect(names).not.toContain(neighbor.tenantName)
    }
  } else {
    await expectForbidden(await request.get('/management/user/page', { headers }))
  }
})

test('local storage uploads and downloads with the same root', async ({ request }) => {
  const { tenantEnabled } = await loginConfig(request)
  const headers = await token(request, 'admin', adminPassword, tenantEnabled ? 'PLATFORM' : undefined)
  const content = `core-smoke-${randomUUID()}`
  const upload = await request.post('/common/file/upload', {
    headers,
    multipart: { file: { name: 'core-smoke.txt', mimeType: 'text/plain', buffer: Buffer.from(content) } },
  })
  expect(upload.status()).toBe(200)
  const url = await upload.text()
  expect(url).toMatch(/^\/common\/file\/download\/[a-f0-9]+\.txt$/)
  const download = await request.get(url)
  expect(download.status()).toBe(200)
  expect(await download.text()).toBe(content)
  expect(download.headers()['x-content-type-options']).toBe('nosniff')
  expect(download.headers()['content-disposition']).toMatch(/^attachment;/)
})
