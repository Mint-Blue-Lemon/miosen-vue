import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext, type APIResponse, type Page } from '@playwright/test'

const adminPassword = process.env.CORE_ADMIN_PASSWORD!
const expectedTenancy = process.env.CORE_E2E_EXPECT_TENANCY === 'true'
const expectedRegistration = process.env.CORE_E2E_EXPECT_REGISTRATION !== 'false'

type LoginConfig = { tenantEnabled: boolean; passwordRegistrationEnabled: boolean; tenantSelfServiceEnabled: boolean }
type Menu = { path?: string; children?: Menu[] }
const managementPages = [
  ['/user', '用户管理', '/management/user/page', '账号'],
  ['/role', '角色管理', '/management/role/page', '角色名称'],
  ['/dept', '部门管理', '/management/dept/tree', '部门名称'],
  ['/user-menu', '菜单授权', '/management/role', '角色列表'],
  ['/menu', '菜单管理', '/management/menu', '页面路径'],
  ['/api-config', '接口管理', '/management/api/page', '请求方法'],
  ['/tenant-management', '租户管理', '/management/tenant/page', '租户编码'],
  ['/api-key', 'API 密钥', '/common/auth/api-key/list', '密钥名称'],
  ['/dict', '字典管理', '/management/dict/type/page', '字典名称'],
  ['/config', '参数配置', '/management/config/page', '配置键'],
  ['/upload-config', '存储配置', '/management/upload/config/page', '本地文件存储'],
  ['/social-provider', '第三方登录', '/management/social-provider', '回调地址'],
  ['/files', '文件管理', '/common/file/page', '文件名称'],
  ['/login-log', '登录日志', '/management/loginLog', '登录时间'],
  ['/operation-log', '操作日志', '/management/operLog', '操作模块'],
  ['/server-monitor', '服务监控', '/management/monitor/server', '服务器监控'],
  ['/redis-monitor', '缓存监控', '/management/monitor/redis', 'Redis 版本'],
  ['/druid-monitor', '连接池监控', '/management/monitor/druid', '数据库监控'],
  ['/nacos-monitor', 'Nacos 监控', '/management/monitor/nacos/services', '服务列表'],
  ['/notify-maintenance', '通知维护', '/messaging/notify/config/page', '通知配置'],
  ['/notification', '我的通知', '/messaging/notification/list', '标题'],
] as const
type UserPage = { records: { username: string }[] }
type Department = { id: number; name: string; parentId: number; ancestors: string; children?: Department[] }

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

async function browserLogin(page: Page, config: LoginConfig, username = 'admin', password = adminPassword) {
  await page.goto('/login')
  if (config.tenantEnabled) await page.getByRole('textbox', { name: '企业编码' }).fill('PLATFORM')
  else await expect(page.getByRole('textbox', { name: '企业编码' })).toHaveCount(0)
  await page.getByRole('textbox', { name: '用户名' }).fill(username)
  await page.getByLabel('密码', { exact: true }).fill(password)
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

test.describe('seeded management pages', () => {
  test('menu catalog has a browser check for every authorized page', async ({ request }) => {
    const config = await loginConfig(request)
    const headers = await token(request, 'admin', adminPassword, config.tenantEnabled ? 'PLATFORM' : undefined)
    const data = await ok<{ menus: Menu[] }>(await request.get('/management/user/getUserMenus', { headers }))
    const expected = managementPages.map(([path]) => path).filter(path => config.tenantEnabled || path !== '/tenant-management')
    expect([...new Set(paths(data.menus))].sort()).toEqual(expected.sort())
  })

  for (const [path, name, api, visibleText] of managementPages) {
    test(`${name} (${path})`, async ({ page, request }) => {
      const config = await loginConfig(request)
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.name))
      await browserLogin(page, config)
      const link = page.getByRole('link', { name, exact: true }).first()
      if (path === '/tenant-management' && !config.tenantEnabled) {
        await expect(link).toHaveCount(0)
        const headers = await token(request, 'admin', adminPassword)
        await expectForbidden(await request.get(api, { headers }))
        await expectForbidden(await request.post('/management/tenant', {
          headers,
          data: { name: 'Disabled tenancy probe', tenantCode: `OFF_${randomUUID().slice(0, 8)}` },
        }))
        return
      }

      const mainRequest = page.waitForResponse(response => response.request().method() === 'GET'
        && new URL(response.url()).pathname === api)
      await link.click()
      await expect(page).toHaveURL(url => url.pathname === path)
      const response = await mainRequest
      if (path === '/nacos-monitor') {
        // Nacos is an optional dependency. An unconfigured standalone must show a useful state.
        expect(response.ok()).toBe(true)
        const body = await response.json() as { code: number; msg: string }
        if (Number(body.code) !== 200) {
          expect(Number(body.code)).toBe(500)
          expect(body.msg).toBe('未配置 Nacos 监控')
          await expect(page.locator('.el-alert__title').filter({ hasText: body.msg })).toBeVisible()
        }
      } else {
        await ok(response)
      }
      await expect(page.getByText(visibleText, { exact: true }).first()).toBeVisible()
      expect(errors).toEqual([])
    })
  }
})

test('menu authorization searches users on the server and handles no results', async ({ page, request }) => {
  await browserLogin(page, await loginConfig(request))
  await page.getByRole('link', { name: '菜单授权', exact: true }).first().click()
  await page.locator('.user-list-card').getByText('用户', { exact: true }).click()
  const search = page.getByRole('textbox', { name: '搜索用户' })
  const searchUser = async (username: string) => {
    const response = page.waitForResponse(res => {
      const url = new URL(res.url())
      return url.pathname === '/management/user/page' && url.searchParams.get('username') === username
    })
    await search.fill(username)
    const result = await response
    expect(new URL(result.url()).searchParams.get('pageSize')).toBe('20')
    return ok<UserPage>(result)
  }
  expect((await searchUser(`missing_${randomUUID()}`)).records).toEqual([])
  await expect(page.getByText('没有匹配的用户')).toBeVisible()
  expect((await searchUser('admin')).records.some(user => user.username === 'admin')).toBe(true)
  await expect(page.getByRole('button', { name: /^admin\b/ }).first()).toBeVisible()
})

for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test(`lists pass mouse wheel scrolling to the page at ${viewport.width}px`, async ({ page, request }) => {
    await page.setViewportSize(viewport)
    await browserLogin(page, await loginConfig(request))
    for (const path of ['/menu', '/api-config']) {
      await page.goto(path)
      const table = page.locator('.table-card .el-table')
      await expect(table.locator('.el-table__row').first()).toBeVisible()
      await expect(page.locator('.el-loading-mask:visible')).toHaveCount(0)
      const main = page.locator('.app-main')
      await expect.poll(() => main.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(100)
      await table.locator('.el-table__row').first().hover()
      const before = await main.evaluate(el => el.scrollTop)
      await page.mouse.wheel(0, 300)
      await expect.poll(() => main.evaluate(el => el.scrollTop)).toBeGreaterThan(before + 50)
      const after = await main.evaluate(el => el.scrollTop)
      await page.mouse.wheel(0, -180)
      await expect.poll(() => main.evaluate(el => el.scrollTop)).toBeLessThan(after - 50)
      const wrap = table.locator('.el-scrollbar__wrap')
      if (await wrap.evaluate(el => el.scrollWidth > el.clientWidth + 20)) {
        await table.locator('.el-table__row').first().hover()
        const left = await wrap.evaluate(el => el.scrollLeft)
        await page.mouse.wheel(160, 0)
        await expect.poll(() => wrap.evaluate(el => el.scrollLeft)).toBeGreaterThan(left)
      }
    }
  })
}

test('menu API selector shows names, searches routes and preserves draft selections', async ({ page, request }, testInfo) => {
  await browserLogin(page, await loginConfig(request))
  await page.getByRole('link', { name: '菜单管理', exact: true }).first().click()
  const menuRow = page.getByRole('row').filter({ has: page.getByRole('cell', { name: '/notification', exact: true }) })
  const bindingResponse = page.waitForResponse(res => new URL(res.url()).pathname.startsWith('/management/api/menuApi/'))
  await menuRow.getByRole('button', { name: '编辑', exact: true }).click()
  const bound = await ok<{ id: number }[]>(await bindingResponse)
  const edit = page.getByRole('dialog', { name: '编辑菜单', exact: true })
  const open = edit.getByRole('button', { name: /^已绑定 \d+ 个接口$/ })
  const catalogResponse = page.waitForResponse(res => new URL(res.url()).pathname === '/management/api/list')
  await open.click()
  const catalog = await ok<{ id: number; description: string; path: string; httpMethod: string }[]>(await catalogResponse)
  expect(catalog.length).toBeGreaterThan(0)
  expect(catalog.filter(api => !api.description?.trim()).map(api => api.path), '启用接口应登记可读名称').toEqual([])
  const target = catalog.find(api => api.path === '/messaging/notification/list' && api.httpMethod === 'GET')!
  expect(target).toBeTruthy()
  const picker = page.getByRole('dialog', { name: '选择接口', exact: true })
  const search = picker.getByRole('textbox', { name: '搜索接口' })
  const apiList = picker.locator('.api-tree-box')
  await apiList.hover({ position: { x: 120, y: 100 } })
  const pageScroll = await page.locator('.app-main').evaluate(el => el.scrollTop)
  await page.mouse.wheel(0, 400)
  await expect.poll(() => apiList.evaluate(el => el.scrollTop)).toBeGreaterThan(100)
  const listScroll = await apiList.evaluate(el => el.scrollTop)
  await page.mouse.wheel(0, -200)
  await expect.poll(() => apiList.evaluate(el => el.scrollTop)).toBeLessThan(listScroll)
  await expect.poll(() => page.locator('.app-main').evaluate(el => el.scrollTop)).toBe(pageScroll)
  const option = picker.locator('.el-tree-node__content').filter({
    has: page.getByText(target.description, { exact: true }),
  })
  const initiallyChecked = bound.some(api => api.id === target.id)
  const checkbox = option.getByRole('checkbox')
  await search.fill(target.description)
  await expect(option.locator('.api-option__name')).toHaveText(target.description)
  await expect(option.locator('.api-option__path')).toHaveText(target.path)
  await expect(checkbox).toBeChecked({ checked: initiallyChecked })
  await search.fill('  /MESSAGING/NOTIFICATION/LIST  ')
  await expect(option).toBeVisible()
  await option.locator('.el-checkbox').click()
  await expect(checkbox).toBeChecked({ checked: !initiallyChecked })
  await picker.getByRole('button', { name: '取消', exact: true }).click()
  await expect(open).toHaveText(new RegExp(`已绑定 ${bound.length} 个接口`))
  await open.click()
  await expect(checkbox).toBeChecked({ checked: initiallyChecked })
  await search.fill(target.description)
  await option.locator('.el-checkbox').click()
  await expect(checkbox).toBeChecked({ checked: !initiallyChecked })
  await picker.getByRole('button', { name: '确定', exact: true }).click()
  await expect(open).toHaveText(new RegExp(`已绑定 ${bound.length + (initiallyChecked ? -1 : 1)} 个接口`))
  await open.click()
  await expect(checkbox).toBeChecked({ checked: !initiallyChecked })
  await search.fill(target.description)
  await page.screenshot({ path: testInfo.outputPath('api-selector-desktop.png'), animations: 'disabled' })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(option.locator('.api-option__name')).toBeVisible()
  const dimensions = await picker.evaluate(el => ({ width: el.clientWidth, content: el.scrollWidth, right: el.getBoundingClientRect().right }))
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.width + 1)
  expect(dimensions.right).toBeLessThanOrEqual(391)
  await page.screenshot({ path: testInfo.outputPath('api-selector-mobile.png'), animations: 'disabled' })
  await page.setViewportSize({ width: 1280, height: 720 })
  await picker.getByRole('button', { name: '取消', exact: true }).click()
  await edit.getByRole('button', { name: '取消', exact: true }).click()
  await menuRow.getByRole('button', { name: '编辑', exact: true }).click()
  await expect(open).toHaveText(new RegExp(`已绑定 ${bound.length} 个接口`))
  await open.click()
  await expect(checkbox).toBeChecked({ checked: initiallyChecked })
  await search.fill('/messaging/notification')
  await page.screenshot({ path: testInfo.outputPath('api-selector-documentation.png'), animations: 'disabled' })
})

test('parameter form persists values and reopens with the saved values', async ({ page, request }) => {
  const name = `验收参数 ${randomUUID().slice(0, 8)}`
  const key = `core.e2e.${randomUUID()}`
  const value = '验收值'
  await browserLogin(page, await loginConfig(request))
  await page.getByRole('link', { name: '参数配置', exact: true }).first().click()
  await page.getByRole('button', { name: '新增配置', exact: true }).click()
  const create = page.getByRole('dialog', { name: '新增配置' })
  await create.getByPlaceholder('请输入配置名称').fill(name)
  await create.getByPlaceholder('请输入配置键').fill(key)
  await create.getByPlaceholder('请输入配置值').fill(value)
  const save = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname === '/management/config')
  await create.getByRole('button', { name: '保存', exact: true }).click()
  await ok(await save)
  await expect(create).toHaveCount(0)
  await page.getByPlaceholder('请输入配置名称').fill(name)
  await page.getByRole('button', { name: '搜索', exact: true }).click()
  const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: key, exact: true }) })
  await expect(row.getByRole('cell', { name: value, exact: true })).toBeVisible()
  await row.getByRole('button', { name: '编辑', exact: true }).click()
  const edit = page.getByRole('dialog', { name: '编辑配置' })
  await expect(edit.getByPlaceholder('请输入配置键')).toHaveValue(key)
  await expect(edit.getByPlaceholder('请输入配置值')).toHaveValue(value)
})

test('profile and password forms render and seeded form dictionaries are populated', async ({ page, request }) => {
  const config = await loginConfig(request)
  const headers = await token(request, 'admin', adminPassword, config.tenantEnabled ? 'PLATFORM' : undefined)
  for (const [type, values] of [
    ['sys_user_sex', ['0', '1', '2']],
    ['sys_visible', ['0', '1']],
    ['sys_always_show', ['0', '1']],
    ['sys_cache', ['0', '1']],
    ['sys_data_type', ['L', 'T']],
    ['notify_variable_data_type', ['STRING', 'NUMBER', 'DATE', 'BOOLEAN']],
  ] as const) {
    const options = await ok<{ value: string }[]>(await request.get(`/management/dict/data/type/${type}`, { headers }))
    expect(options.map(option => option.value), type).toEqual(values)
  }

  await browserLogin(page, config)
  await page.goto('/person')
  await expect(page.getByLabel('用户名', { exact: true })).toHaveValue('admin')
  await page.getByRole('combobox', { name: '性别' }).press('ArrowDown')
  await expect(page.getByRole('option', { name: '未知', exact: true })).toBeVisible()
  await page.goto('/password')
  await expect(page.getByPlaceholder('请输入旧密码')).toBeVisible()
  await page.getByRole('button', { name: '确认修改' }).click()
  await expect(page.getByText('请输入旧密码', { exact: true })).toBeVisible()
})

test('a department operator can edit a visible branch without exposing or deleting hidden departments', async ({ page, request }) => {
  const config = await loginConfig(request)
  const headers = await token(request, 'admin', adminPassword, config.tenantEnabled ? 'PLATFORM' : undefined)
  const suffix = randomUUID().slice(0, 8)
  const username = 'dept_' + suffix
  const password = randomUUID()
  const flag = 'ROLE_E2E_DEPT_' + suffix.toUpperCase()
  const deptPath = '/management/dept'

  async function createDepartment(name: string, parentId: number): Promise<Department> {
    expect(await ok(await request.post(deptPath, {
      headers, data: { name, parentId, deptType: 'dept', orderNum: 0, status: 0 },
    }))).toBe(true)
    const tree = await ok<Department[]>(await request.get(deptPath + '/tree', { headers }))
    const dept = findNode(tree, node => node.name === name)
    expect(dept, name).toBeDefined()
    return dept!
  }

  const parent = await createDepartment('验收上级 ' + suffix, 0)
  const branch = await createDepartment('验收分部 ' + suffix, parent.id)
  const child = await createDepartment('验收下级 ' + suffix, branch.id)
  const editCode = await request.post(deptPath, {
    headers, data: { id: branch.id, name: branch.name, parentId: parent.id, deptCode: 'E2E_' + suffix },
  })
  expect(await ok(editCode)).toBe(true)
  const account = await ok<{ tenantId: number }>(await request.get('/management/user/getLoginUser', { headers }))
  expect(await ok(await request.post('/management/role', {
    headers, data: { name: '验收部门管理员 ' + suffix, flag, deptId: branch.id, dataScope: 3, status: 0 },
  }))).toBe(true)
  const roles = await ok<{ id: number; flag: string }[]>(await request.get('/management/role', { headers }))
  const role = roles.find(item => item.flag === flag)
  expect(role).toBeDefined()

  type MenuNode = { id: number; path?: string; buttonType?: string; children?: MenuNode[] }
  const menus = await ok<MenuNode[]>(await request.get('/management/menu', { headers }))
  const deptMenu = findNode(menus, node => node.path === '/dept')
  expect(deptMenu).toBeDefined()
  const buttons = deptMenu!.children!.filter(node => ['edit', 'delete'].includes(node.buttonType ?? ''))
  expect(buttons).toHaveLength(2)
  await ok(await request.post('/management/role/roleMenu/' + role!.id + '?linkage=true', {
    headers, data: [deptMenu!.id, ...buttons.map(button => button.id)],
  }))
  await ok(await request.get('/management/user/getUserMenus', { headers }))
  expect(await ok(await request.post('/management/user', {
    headers, data: { username, password, role: flag, deptId: branch.id, ...(config.tenantEnabled ? { tenantId: account.tenantId } : {}) },
  }))).toBe(true)
  await expect.poll(async () => {
    const logs = await ok<{ records: { operUrl: string; status: number; operParam?: string }[] }>(
      await request.get('/management/operLog', { headers, params: { title: '用户管理', operName: 'admin' } }),
    )
    const latest = logs.records.find(log => log.operUrl === '/management/user' && log.status === 0)
    return latest ? (latest.operParam ? 'has request body' : 'no request body') : 'missing log'
  }).toBe('no request body')

  await browserLogin(page, config, username, password)
  await page.getByRole('link', { name: '部门管理', exact: true }).first().click()
  const branchRow = page.getByRole('row').filter({ has: page.getByRole('cell', { name: branch.name, exact: true }) })
  await expect(branchRow).toBeVisible()
  await expect(page.getByRole('cell', { name: parent.name, exact: true })).toHaveCount(0)
  await expect(page.getByRole('cell', { name: child.name, exact: true })).toHaveCount(0)
  await branchRow.getByRole('button', { name: '编辑', exact: true }).click()
  const edit = page.getByRole('dialog', { name: '编辑部门' })
  await expect(edit.getByText('保留当前上级（不可见）', { exact: true })).toBeVisible()
  await expect(edit.getByPlaceholder('如 DEPT_RD')).toHaveValue('E2E_' + suffix)
  await edit.getByPlaceholder('如 DEPT_RD').clear()
  await edit.getByPlaceholder('请输入部门名称').fill(branch.name + '已修改')
  const save = page.waitForResponse(res => res.request().method() === 'POST' && new URL(res.url()).pathname === deptPath)
  await edit.getByRole('button', { name: '保存', exact: true }).click()
  expect(await ok(await save)).toBe(true)

  await page.reload()
  const savedRow = page.getByRole('row').filter({ has: page.getByRole('cell', { name: branch.name + '已修改', exact: true }) })
  await expect(savedRow).toBeVisible()
  const saved = await ok<Department>(await request.get(deptPath + '/' + branch.id, { headers }))
  expect(saved.parentId).toBe(parent.id)
  expect(saved.ancestors).toBe(branch.ancestors)
  expect(saved).toMatchObject({ deptCode: null })
  await savedRow.getByRole('button', { name: '删除', exact: true }).click()
  await page.getByRole('button', { name: '确定', exact: true }).click()
  await expect(page.getByText('存在子部门，不允许删除', { exact: true })).toBeVisible()
  await expect(savedRow).toBeVisible()

  expect(await ok(await request.delete(deptPath + '/' + child.id, { headers }))).toBe(true)
  const memberGuard = await request.delete(deptPath + '/' + branch.id, { headers })
  expect(await memberGuard.json()).toMatchObject({ code: 603, msg: '部门下存在用户，不允许删除' })
  await expect.poll(async () => {
    const logs = await ok<{ records: { operUrl: string; status: number }[] }>(await request.get('/management/operLog', {
      headers, params: { title: '部门管理', operName: username },
    }))
    return logs.records.map(log => [log.operUrl, log.status])
  }).toEqual(expect.arrayContaining([[deptPath, 0], [deptPath + '/' + branch.id, 1]]))
})

function findNode<T extends { children?: T[] }>(nodes: T[], predicate: (node: T) => boolean): T | undefined {
  for (const node of nodes) {
    if (predicate(node)) return node
    const child = findNode(node.children ?? [], predicate)
    if (child) return child
  }
}

test('social login can recover from a callback error or a missing binding token', async ({ page }) => {
  await page.goto('/social/callback?error=access_denied')
  await expect(page.getByRole('heading', { name: '第三方登录', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '返回登录页' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/social/bind-account')
  await expect(page.getByText('缺少绑定令牌，请重新发起第三方登录。', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '重新登录', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
})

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
  for (const path of ['/management/tenant/page', '/management/api/page', '/management/api/sync-states', '/management/api/1/revisions', '/management/api/1/definition', '/messaging/notify/config/page']) {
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

test('API sync preserves revisions, route IDs and menu bindings when definitions are unchanged', async ({ request }) => {
  const config = await loginConfig(request)
  const headers = await token(request, 'admin', adminPassword, config.tenantEnabled ? 'PLATFORM' : undefined)
  type Api = { id: number; path: string; httpMethod: string; revision: number; permType: number; status: number }
  const before = await ok<Api[]>(await request.get('/management/api/list', { headers }))
  const target = before.find(api => api.path === '/management/user/page' && api.httpMethod === 'GET')!
  expect(target.revision).toBeGreaterThan(0)
  const definition = await ok<{ definition: { contract: { openapi: string; paths: Record<string, unknown> } } }>(await request.get(`/management/api/${target.id}/definition`, { headers }))
  expect(definition.definition.contract.openapi).toBe('3.0.3')
  expect(definition.definition.contract.paths).toHaveProperty('/management/user/page')
  await ok(await request.post('/management/api/sync', { headers }))
  await ok(await request.post('/management/api/sync', { headers }))
  const after = await ok<Api[]>(await request.get('/management/api/list', { headers }))
  const identity = (rows: Api[]) => rows.map(({ id, path, httpMethod, revision, permType, status }) => ({ id, path, httpMethod, revision, permType, status })).sort((a, b) => a.id - b.id)
  expect(identity(after)).toEqual(identity(before))
  expect(await ok(await request.get(`/management/api/${target.id}/definition`, { headers }))).toEqual(definition)
  const history = await ok<{ records: { revision: number; snapshotJson?: string }[]; total: number }>(await request.get(`/management/api/${target.id}/revisions`, { headers }))
  expect(history.records[0]!.revision).toBe(target.revision)
  expect(history.records.every(row => !row.snapshotJson)).toBe(true)
  const states = await ok<{ serviceName: string; status: string }[]>(await request.get('/management/api/sync-states', { headers }))
  expect(states.map(state => state.serviceName)).toEqual(expect.arrayContaining(['auth', 'system', 'messaging']))
  expect(states.every(state => state.status === 'SYNCED')).toBe(true)
})

test('API revision data is unavailable to an ordinary account and anonymous visitors', async ({ request }) => {
  const config = await loginConfig(request)
  const adminHeaders = await token(request, 'admin', adminPassword, config.tenantEnabled ? 'PLATFORM' : undefined)
  const account = await ok<{ tenantId: number }>(await request.get('/management/user/getLoginUser', { headers: adminHeaders }))
  const departments = await ok<Department[]>(await request.get('/management/dept/tree', { headers: adminHeaders }))
  const username = 'api_' + randomUUID().slice(0, 8)
  const password = randomUUID()
  await ok(await request.post('/management/user', { headers: adminHeaders,
    data: { username, password, role: 'ROLE_USER', deptId: departments[0]!.id, ...(config.tenantEnabled ? { tenantId: account.tenantId } : {}) },
  }))
  const users = await ok<{ records: { id: number; username: string }[] }>(await request.get('/management/user/page', { headers: adminHeaders, params: { username } }))
  const id = users.records.find(user => user.username === username)!.id
  try {
    const headers = await token(request, username, password, config.tenantEnabled ? 'PLATFORM' : undefined)
    await ok(await request.get('/management/user/getUserMenus', { headers }))
    for (const path of ['/management/api/sync-states', '/management/api/1/revisions', '/management/api/1/definition']) {
      expect((await request.get(path)).status()).toBe(401)
      await expectForbidden(await request.get(path, { headers }))
    }
  } finally { await ok(await request.delete(`/management/user/${id}`, { headers: adminHeaders })) }
})

for (const width of [1280, 390]) {
  test(`API revision history and definition fit ${width}px`, async ({ page, request }, testInfo) => {
    await page.setViewportSize({ width, height: 900 })
    await browserLogin(page, await loginConfig(request))
    await page.goto('/api-config')
    await expect(page.getByRole('button', { name: '变更记录' }).first()).toBeVisible()
    await page.getByRole('button', { name: '变更记录' }).first().click()
    const drawer = page.getByRole('dialog', { name: '接口变更记录' })
    await expect(drawer.locator('.api-revision-title strong').first()).toHaveText(/^修订 \d+$/)
    await drawer.getByRole('tab', { name: '当前定义' }).click()
    await expect(drawer.getByRole('heading', { name: '关联菜单' })).toBeVisible()
    await expect(drawer.locator('.api-definition')).toContainText('"openapi": "3.0.3"')
    await expect(drawer.locator('.api-definition')).not.toContainText('"nodeType"')
    const dimensions = await drawer.evaluate(el => ({ width: el.clientWidth, scroll: el.scrollWidth }))
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({ path: testInfo.outputPath(`api-history-${width}.png`), animations: 'disabled' })
  })
}

test('API permission writes retain definitions and reject a stale form version', async ({ request }) => {
  const config = await loginConfig(request)
  const headers = await token(request, 'admin', adminPassword, config.tenantEnabled ? 'PLATFORM' : undefined)
  type Api = { id: number; status: number; permType: number; version: number; revision: number }
  const read = async () => (await ok<{ records: Api[] }>(await request.get('/management/api/page', {
    headers, params: { path: '/management/api/services', httpMethod: 'GET' },
  }))).records[0]!
  const original = await read()
  const definition = await ok(await request.get(`/management/api/${original.id}/definition`, { headers }))
  try {
    await ok(await request.put('/management/api', { headers, data: {
      id: original.id, permType: original.permType, status: 1, version: original.version,
      description: 'This field must not overwrite the scanned definition', apiVersion: 'invalid-override',
    } }))
    const disabled = await read()
    expect(disabled.status).toBe(1)
    expect(disabled.version).toBeGreaterThan(original.version)
    expect(disabled.revision).toBe(original.revision)
    expect(await ok(await request.get(`/management/api/${original.id}/definition`, { headers }))).toEqual(definition)
    const stale = await request.put('/management/api', { headers, data: {
      id: original.id, permType: original.permType, status: original.status, version: original.version,
    } })
    expect(stale.ok() ? Number((await stale.json()).code) : stale.status()).toBe(409)
    expect((await read()).status).toBe(1)
  } finally {
    const current = await read()
    await ok(await request.put('/management/api', { headers, data: {
      id: original.id, permType: original.permType, status: original.status, version: current.version,
    } }))
  }
})

test('API revision pages show differences, retry failures and reset when reopened', async ({ page, request }) => {
  await browserLogin(page, await loginConfig(request))
  const requestedPages: number[] = []
  let failSecondPage = true
  await page.route('**/management/api/*/revisions?*', async route => {
    const query = new URL(route.request().url()).searchParams
    const pageNum = Number(query.get('pageNum'))
    requestedPages.push(pageNum)
    expect(query.get('pageSize')).toBe('10')
    if (pageNum === 2 && failSecondPage) {
      failSecondPage = false
      await route.fulfill({ json: { code: 500, msg: '修订记录暂不可用' } })
      return
    }
    const revisions = pageNum === 1 ? Array.from({ length: 10 }, (_, index) => 11 - index) : [1]
    await route.fulfill({ json: { code: 200, data: { total: 11, records: revisions.map(revision => ({
      id: revision, revision, changeType: 'METADATA', releaseId: 'fixture-release', generation: 12,
      summary: '接口说明已更新', createTime: '2026-12-07 10:00:00',
      diffJson: JSON.stringify([{ field: '/name', before: '"原接口名称"', after: '"新接口名称"' }]),
    })) } } })
  })
  await page.goto('/api-config')
  await page.getByRole('button', { name: '变更记录' }).first().click()
  const drawer = page.getByRole('dialog', { name: '接口变更记录' })
  await expect(drawer.getByText('修订 11', { exact: true })).toBeVisible()
  await drawer.getByRole('button', { name: '字段差异' }).first().click()
  await expect(drawer.getByText('"原接口名称"', { exact: true }).first()).toBeVisible()
  await expect(drawer.getByText('"新接口名称"', { exact: true }).first()).toBeVisible()
  await drawer.locator('.btn-next').click()
  await expect(drawer.getByText('修订记录暂不可用', { exact: true })).toBeVisible()
  await drawer.getByRole('button', { name: '重新加载' }).click()
  await expect(drawer.getByText('修订 1', { exact: true })).toBeVisible()
  await expect(drawer.getByText('修订 11', { exact: true })).toHaveCount(0)
  await drawer.locator('.el-drawer__close-btn').click()
  await page.getByRole('button', { name: '变更记录' }).first().click()
  await expect(drawer.getByText('修订 11', { exact: true })).toBeVisible()
  expect(requestedPages).toEqual([1, 2, 2, 1])
})

test('API sync failure refreshes the visible service state and a retry recovers', async ({ page, request }) => {
  await browserLogin(page, await loginConfig(request))
  let failNextSync = true
  let showFailure = false
  await page.route('**/management/api/sync', async route => {
    showFailure = failNextSync
    if (failNextSync) {
      failNextSync = false
      await route.fulfill({ json: { code: 500, msg: '本次接口同步未完成' } })
    } else await route.continue()
  })
  await page.route('**/management/api/sync-states', async route => {
    if (showFailure) {
      await route.fulfill({ json: { code: 200, data: [{ serviceName: 'system', status: 'FAILED',
        releaseId: '1.0.0', generation: 10, lastAttemptReleaseId: 'fixture-release', lastError: '测试失败状态',
      }] } })
    } else await route.continue()
  })
  await page.goto('/api-config')
  await page.getByRole('button', { name: '服务同步状态' }).click()
  await page.getByRole('button', { name: '同步接口', exact: true }).click()
  await expect(page.locator('.api-sync-status').getByText('同步失败', { exact: true })).toBeVisible()
  await expect(page.locator('.api-sync-status').getByText('fixture-release', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '同步接口', exact: true }).click()
  await expect(page.locator('.api-sync-status').getByText('同步失败', { exact: true })).toHaveCount(0)
  const states = await ok<unknown[]>(await page.request.get('/management/api/sync-states', {
    headers: await token(page.request, 'admin', adminPassword, expectedTenancy ? 'PLATFORM' : undefined),
  }))
  await expect(page.locator('.api-sync-status').getByText('已同步', { exact: true })).toHaveCount(states.length)
})

test('API versions share one catalog entry and one menu binding with selectable definitions', async ({ page, request }) => {
  const config = await loginConfig(request)
  await browserLogin(page, config)
  const headers = await token(request, 'admin', adminPassword, config.tenantEnabled ? 'PLATFORM' : undefined)
  type Api = { id: number; serviceName: string; httpMethod: string; path: string; availableVersions: string[] }
  const apis = await ok<Api[]>(await request.get('/management/api/list', { headers }))
  const keys = apis.map(api => `${api.serviceName}|${api.httpMethod}|${api.path}`)
  expect(new Set(keys).size).toBe(apis.length)
  const target = apis.find(api => api.path === '/management/user/page' && api.httpMethod === 'GET')!
  const expectedVersions = (process.env.CORE_E2E_API_VERSIONS || '1.0.0').split(',')
  expect(target.availableVersions).toEqual(expectedVersions)
  const original = await ok<{ menus: { id: number }[] }>(await request.get(`/management/api/${target.id}/definition`, { headers }))
  for (const version of expectedVersions) {
    const filtered = await ok<{ records: Api[]; total: number }>(await request.get('/management/api/page', {
      headers, params: { path: target.path, httpMethod: 'GET', apiVersion: version },
    }))
    expect(filtered.records.filter(api => api.path === target.path).map(api => api.id)).toEqual([target.id])
    const selected = await ok<{ definition: { apiVersion: string }; menus: { id: number }[] }>(await request.get(`/management/api/${target.id}/definition`, {
      headers, params: { apiVersion: version },
    }))
    expect(selected.definition.apiVersion).toBe(version)
    expect(selected.menus).toEqual(original.menus)
  }
  await page.goto('/api-config')
  await page.getByRole('button', { name: '变更记录' }).first().click()
  const drawer = page.getByRole('dialog', { name: '接口变更记录' })
  await drawer.getByRole('tab', { name: '当前定义' }).click()
  const select = drawer.getByRole('combobox', { name: '运行定义版本' })
  await expect(select).toBeVisible()
  await drawer.locator('.el-select').click()
  await page.getByRole('option', { name: expectedVersions[0]!, exact: true }).click()
  await expect(drawer.locator('.api-definition')).toContainText(`"apiVersion": "${expectedVersions[0]}"`)
})
