import { randomUUID, createHash } from 'node:crypto'
import { expect, test, type APIRequestContext, type APIResponse, type Page } from '@playwright/test'

const tenancy = process.env.CORE_E2E_EXPECT_TENANCY === 'true'
const suffix = () => randomUUID().slice(0, 8)
const digest = (data: Buffer) => createHash('sha256').update(data).digest('hex')

async function ok(response: APIResponse): Promise<any> {
  expect(response.ok(), new URL(response.url()).pathname).toBe(true)
  const body = await response.json()
  expect(Number(body.code), body.msg).toBe(200)
  return body.data
}

async function rejected(response: APIResponse) {
  const code = response.ok() ? Number((await response.json()).code) : response.status()
  expect(code).not.toBe(200)
}

async function auditRows(request: APIRequestContext, headers: Record<string, string>, title: string) {
  return (await ok(await request.get('/management/operLog', { headers, params: { title, pageNum: 1, pageSize: 100 } }))).records as any[]
}

async function expectSecretAbsentFromNewAudit(request: APIRequestContext, headers: Record<string, string>,
  title: string, path: string, before: Set<string>, secret: string) {
  await expect.poll(async () => {
    const rows = (await auditRows(request, headers, title))
      .filter(row => !before.has(String(row.id)) && row.operUrl === path && row.status === 0)
    return rows.length > 0 && rows.every(row => !JSON.stringify(row).includes(secret) && !row.operParam)
  }).toBe(true)
}

async function login(request: APIRequestContext, username = 'admin', password = process.env.CORE_ADMIN_PASSWORD!) {
  const account = await ok(await request.post('/management/user/login', {
    data: { username, password, ...(tenancy ? { tenantCode: 'PLATFORM' } : {}) },
  }))
  expect(account.token).toBeTruthy()
  return { Authorization: `Bearer ${account.token}` }
}

async function user(request: APIRequestContext, headers: Record<string, string>) {
  const username = `feature_${suffix()}`, password = randomUUID()
  const self = await ok(await request.get('/management/user/getLoginUser', { headers }))
  await ok(await request.post('/management/user', { headers, data: {
    username, password, nickname: username, role: 'ROLE_USER', ...(tenancy ? { tenantId: self.tenantId } : {}),
  } }))
  return { username, password }
}

async function browserLogin(page: Page, username = 'admin', password = process.env.CORE_ADMIN_PASSWORD!) {
  await page.goto('/login')
  if (tenancy) await page.getByRole('textbox', { name: '企业编码' }).fill('PLATFORM')
  await page.getByRole('textbox', { name: '用户名' }).fill(username)
  await page.getByLabel('密码', { exact: true }).fill(password)
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(page).toHaveURL(/\/home$/)
}

test('profile avatar upload, persisted fields and actual password rotation', async ({ page, request }) => {
  const member = await user(request, await login(request))
  await browserLogin(page, member.username, member.password)
  await page.goto('/person')
  await page.getByRole('textbox', { name: '昵称' }).fill('功能验收成员')
  await page.getByRole('textbox', { name: '邮箱' }).fill('feature@example.invalid')
  const policy = page.waitForResponse(res => new URL(res.url()).pathname === '/common/file/upload-policy')
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZAAAAABJRU5ErkJggg==', 'base64')
  await page.locator('input[type=file]').setInputFiles({ name: 'avatar.png', mimeType: 'image/png', buffer: image })
  expect((await ok(await policy)).uploadMode).toBe('server')
  await expect(page.getByText('上传成功', { exact: true })).toBeVisible()
  await expect(page.getByText('当前存储方式不支持直传', { exact: false })).toHaveCount(0)
  const saved = page.waitForResponse(res => res.request().method() === 'POST' && new URL(res.url()).pathname === '/management/user/profile')
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await ok(await saved)
  await page.reload()
  await expect(page.getByRole('textbox', { name: '昵称' })).toHaveValue('功能验收成员')
  await expect(page.getByRole('textbox', { name: '邮箱' })).toHaveValue('feature@example.invalid')
  await expect(page.locator('.file-preview-img img')).toBeVisible()
  const avatar = await page.locator('.file-preview-img img').getAttribute('src')
  expect(digest(await (await page.request.get(avatar!)).body())).toBe(digest(image))

  await page.goto('/password')
  await page.getByLabel('旧密码', { exact: true }).fill(member.password)
  const next = randomUUID()
  await page.getByLabel('新密码', { exact: true }).fill(next)
  await page.getByLabel('确认密码', { exact: true }).fill(next)
  await page.getByRole('button', { name: '确认修改' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await rejected(await page.request.post('/management/user/login', { data: {
    username: member.username, password: member.password, ...(tenancy ? { tenantCode: 'PLATFORM' } : {}),
  } }))
  await browserLogin(page, member.username, next)
  await page.goto('/person')
  await expect(page.getByRole('textbox', { name: '昵称' })).toHaveValue('功能验收成员')
})

test('deleted file is uploaded again without reusing its removed object', async ({ request }) => {
  const headers = await login(request), name = `reupload_${suffix()}.txt`
  const buffer = Buffer.from(`reupload ${randomUUID()}`)
  const upload = async () => {
    const response = await request.post('/common/file/upload', { headers, multipart: {
      file: { name, mimeType: 'text/plain', buffer },
    } })
    expect(response.ok()).toBe(true)
    const url = await response.text()
    expect(url).toMatch(/^\/common\/file\//)
    return url
  }
  const first = await upload()
  expect(await upload()).toBe(first)
  const records = (await ok(await request.get('/common/file/page', { headers, params: { pageNum: 1, pageSize: 20, name } }))).records
  expect(records).toHaveLength(2)
  await ok(await request.delete(`/common/file/${records[0].id}`, { headers }))
  expect((await request.get(first)).ok()).toBe(true)
  await ok(await request.delete(`/common/file/${records[1].id}`, { headers }))
  const second = await upload()
  expect(second).not.toBe(first)
  const content = await request.get(second)
  expect(content.ok()).toBe(true)
  expect(digest(await content.body())).toBe(digest(buffer))
})

test('chunk upload supports retry, missing-part rejection, ownership, merge and cancel', async ({ request }) => {
  const headers = await login(request)
  const neighbor = await user(request, headers)
  const other = await login(request, neighbor.username, neighbor.password)
  const { chunkSize } = await ok(await request.get('/common/file/chunk/config', { headers }))
  const buffer = Buffer.alloc(chunkSize + 37, 42), fileName = `chunks_${suffix()}.bin`
  const init = await ok(await request.post('/common/file/chunk/init', { headers, data: { fileName, fileSize: buffer.length } }))
  expect(init.totalChunks).toBe(2)
  await rejected(await request.get(`/common/file/chunk/uploaded/${init.uploadId}`, { headers: other }))
  const part = async (index: number) => ok(await request.post('/common/file/chunk/upload', { headers, multipart: {
    uploadId: init.uploadId, chunkIndex: String(index), totalChunks: '2', fileName, fileSize: String(buffer.length),
    file: { name: 'part.bin', mimeType: 'application/octet-stream', buffer: buffer.subarray(index * chunkSize, (index + 1) * chunkSize) },
  } }))
  await part(1)
  await part(1)
  expect((await ok(await request.get(`/common/file/chunk/uploaded/${init.uploadId}`, { headers }))).uploaded).toEqual([1])
  await rejected(await request.post('/common/file/chunk/merge', { headers, data: { uploadId: init.uploadId } }))
  await part(0)
  const merged = await ok(await request.post('/common/file/chunk/merge', { headers, data: { uploadId: init.uploadId, fileName, fileSize: buffer.length } }))
  expect(digest(await (await request.get(merged.url)).body())).toBe(digest(buffer))
  const cancel = await ok(await request.post('/common/file/chunk/init', { headers, data: { fileName, fileSize: 1 } }))
  await rejected(await request.delete(`/common/file/chunk/cancel/${cancel.uploadId}`, { headers: other }))
  await ok(await request.delete(`/common/file/chunk/cancel/${cancel.uploadId}`, { headers }))
  await rejected(await request.post('/common/file/chunk/merge', { headers, data: { uploadId: cancel.uploadId } }))
})

test('notification editor saves and reloads variables and templates, deletion clears dependencies', async ({ page }) => {
  await browserLogin(page)
  await page.goto('/notify-maintenance')
  await page.getByRole('button', { name: '新增通知' }).click()
  const drawer = page.getByRole('dialog')
  const code = `FEATURE_${suffix().toUpperCase()}`
  await drawer.getByRole('textbox', { name: /通知编码$/ }).fill(code)
  await drawer.getByRole('textbox', { name: /通知名称$/ }).fill(code)
  await drawer.getByRole('button', { name: '新增变量' }).click()
  const row = drawer.locator('.el-table__body tbody tr').first()
  await row.locator('input').nth(0).fill('验收值')
  await row.locator('input').nth(1).fill('value')
  await drawer.getByRole('textbox', { name: '标题模板' }).fill('验收 ${value}')
  await drawer.getByRole('textbox', { name: '内容模板' }).fill('已完成 ${value}')
  await drawer.getByRole('button', { name: '保存全部' }).click()
  await expect(drawer).not.toBeVisible()
  await page.getByRole('button', { name: `编辑通知配置 ${code}`, exact: true }).click()
  await expect(drawer.getByRole('textbox', { name: '标题模板' })).toHaveValue('验收 ${value}')
  await expect(drawer.locator('.el-table__body tbody tr').first().locator('input').nth(1)).toHaveValue('value')
  await drawer.getByRole('button', { name: '取消', exact: true }).click()

  const headers = await page.evaluate(() => ({ Authorization: `Bearer ${JSON.parse(localStorage.getItem('user')!).token}` }))
  const config = await ok(await page.request.get(`/messaging/notify/config/code/${code}`, { headers }))
  const templates = await ok(await page.request.get(`/messaging/notify/channel-template/config/${config.id}`, { headers }))
  await rejected(await page.request.post('/messaging/notify/channel-template', { headers, data: { configId: config.id, channel: 'unknown', status: 0 } }))
  await rejected(await page.request.post('/messaging/notify/channel-template', { headers, data: { configId: config.id, channel: 'sms', status: 0, titleTemplate: 'title', contentTemplate: 'body' } }))
  await ok(await page.request.post('/messaging/notify/config', { headers, data: { ...config, name: `${code} updated` } }))
  await rejected(await page.request.post('/messaging/notify/config', { headers, data: { ...config, name: 'stale write' } }))
  await ok(await page.request.delete(`/messaging/notify/config/${config.id}`, { headers }))
  expect(await ok(await page.request.get(`/messaging/notify/config-var/config/${config.id}`, { headers }))).toEqual([])
  expect(await ok(await page.request.get(`/messaging/notify/channel-template/config/${config.id}`, { headers }))).toEqual([])
  expect(templates).toHaveLength(1)
})

test('social provider settings retain secrets and only expose enabled providers publicly', async ({ request }) => {
  const headers = await login(request), type = `feature_${suffix()}`, secret = randomUUID()
  const loginConfig = await ok(await request.get('/management/user/login'))
  const data = { providerType: type, providerName: type, protocolType: 'oauth2', clientId: 'test-client',
    clientSecret: secret, status: 0, sortNum: 999, authorizeUrl: 'https://example.invalid/authorize',
    tokenUrl: 'https://example.invalid/token', userinfoUrl: 'https://example.invalid/userinfo', redirectUri: 'http://127.0.0.1/callback' }
  const auditBefore = new Set((await auditRows(request, headers, '第三方登录Provider')).map(row => String(row.id)))
  expect(await ok(await request.post('/management/social-provider', { headers, data }))).toBe(true)
  await expectSecretAbsentFromNewAudit(request, headers, '第三方登录Provider', '/management/social-provider', auditBefore, secret)
  const providers = () => request.get('/management/social-provider', { headers }).then(ok)
  const saved = (await providers()).find((item: any) => item.providerType === type)
  expect(saved.clientSecret).toBeUndefined()
  expect(saved.clientSecretConfigured).toBe(true)
  expect(await ok(await request.post('/management/social-provider', { headers, data: { ...saved, clientSecret: '', providerName: '修改后的登录入口' } }))).toBe(true)
  const updated = (await providers()).find((item: any) => item.id === saved.id)
  expect(updated.providerName).toBe('修改后的登录入口')
  expect(updated.clientSecretConfigured).toBe(true)
  await ok(await request.post(`/management/social-provider/status/${saved.id}?status=1`, { headers }))
  const publicProviders = JSON.stringify(await ok(await request.get('/management/social/providers')))
  if (loginConfig.socialRegistrationEnabled) expect(publicProviders).toContain(type)
  else expect(publicProviders).toBe('[]')
  await ok(await request.post(`/management/social-provider/status/${saved.id}?status=0`, { headers }))
  expect(JSON.stringify(await ok(await request.get('/management/social/providers')))).not.toContain(type)
})

test('storage configuration supports masked editing, stale-version rejection and cleanup', async ({ request }) => {
  const headers = await login(request), secret = randomUUID()
  const auditBefore = new Set((await auditRows(request, headers, '上传配置管理')).map(row => String(row.id)))
  const saved = await ok(await request.post('/management/upload/config', { headers, data: {
    name: `feature_${suffix()}`, storageType: 'oss', status: 1, isDefault: 0,
    accessKey: 'test-only-id', secretKey: secret, bucket: 'not-a-real-bucket', endpoint: 'oss-cn-test.example.invalid',
  } }))
  await expectSecretAbsentFromNewAudit(request, headers, '上传配置管理', '/management/upload/config', auditBefore, secret)
  expect(saved.secretKey).toBeUndefined()
  expect(saved.secretKeyConfigured).toBe(true)
  const updated = await ok(await request.post('/management/upload/config', { headers, data: {
    ...saved, name: '修改后的测试存储', accessKey: '', secretKey: '',
  } }))
  expect(updated.name).toBe('修改后的测试存储')
  expect(updated.secretKeyConfigured).toBe(true)
  await rejected(await request.post('/management/upload/config', { headers, data: { ...saved, name: 'stale storage' } }))
  await rejected(await request.post(`/management/upload/config/${saved.id}/default`, { headers }))
  expect(await ok(await request.delete(`/management/upload/config/${saved.id}`, { headers }))).toBe(true)
  expect(await ok(await request.get(`/management/upload/config/${saved.id}`, { headers }))).toBeNull()
})
