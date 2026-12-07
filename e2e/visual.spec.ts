import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext, type Locator, type Page, type TestInfo } from '@playwright/test'

// 此用例会准备真实数据，只能在显式允许的一次性验收环境运行。
const enabled = process.env.CORE_E2E_VISUAL_DATA === 'true'
const tenancy = process.env.CORE_E2E_EXPECT_TENANCY === 'true'
const marker = `visual_${randomUUID().slice(0, 8)}`
const views = [
  ['/home', '工作台'], ['/user', '用户'], ['/role', '角色'], ['/dept', '部门'],
  ['/user-menu', '授权'], ['/menu', '菜单'], ['/api-config', '接口'],
  ['/tenant-management', '租户'], ['/api-key', '密钥'], ['/dict', '字典'],
  ['/config', '参数'], ['/upload-config', '存储'], ['/social-provider', '第三方登录'],
  ['/files', '文件'], ['/login-log', '登录日志'], ['/operation-log', '操作日志'],
  ['/server-monitor', '服务监控'], ['/redis-monitor', '缓存监控'],
  ['/druid-monitor', '连接池'], ['/nacos-monitor', 'Nacos'],
  ['/notify-maintenance', '通知维护'], ['/notification', '我的通知'],
  ['/person', '个人信息'], ['/password', '修改密码'],
] as const

async function result(response: Awaited<ReturnType<APIRequestContext['get']>>) {
  expect(response.ok(), new URL(response.url()).pathname).toBe(true)
  const body = await response.json()
  expect(Number(body.code), body.msg).toBe(200)
  return body.data
}

test.beforeAll(async ({ request }) => {
  test.skip(!enabled, 'Set CORE_E2E_VISUAL_DATA=true only for a disposable installation')
  const account = await result(await request.post('/management/user/login', { data: {
    username: 'admin', password: process.env.CORE_ADMIN_PASSWORD,
    ...(tenancy ? { tenantCode: 'PLATFORM' } : {}),
  } }))
  const headers = { Authorization: `Bearer ${account.token}` }
  const save = async (path: string, data: unknown) => {
    await result(await request.get('/management/user/getUserMenus', { headers }))
    return result(await request.post(path, { headers, data }))
  }
  await save('/management/role', { name: marker, flag: `ROLE_${marker.toUpperCase()}`, dataScope: 1, status: 0, description: '视觉验收角色' })
  await save('/management/config', { name: '视觉验收参数', key: marker, value: '列表及表单回显', type: 'B', status: 0 })
  await save('/management/social-provider', {
    providerType: marker, providerName: '视觉验收登录平台', protocolType: 'oauth2', clientId: 'visual-only',
    clientSecret: randomUUID(), status: 0, sortNum: 999, authorizeUrl: 'https://example.invalid/authorize',
    tokenUrl: 'https://example.invalid/token', userinfoUrl: 'https://example.invalid/userinfo',
    redirectUri: 'http://127.0.0.1/callback',
  })
  await save('/management/upload/config', {
    name: '视觉验收云存储', storageType: 'oss', status: 1, isDefault: 0,
    accessKey: 'visual-only', secretKey: randomUUID(), bucket: 'visual-only', endpoint: 'oss.example.invalid',
  })
  await save('/messaging/notify/channel-account', {
    name: '视觉验收邮箱', channel: 'email', provider: 'smtp', host: 'smtp.example.invalid', port: 587,
    username: 'visual', senderAddress: 'visual@example.invalid', secret: randomUUID(), status: 0, isDefault: 0,
  })
  await save('/messaging/notify/config', { code: marker.toUpperCase(), name: '视觉验收通知', bizType: 'NOTIFICATION', status: 0 })
  await save('/common/auth/api-key/create', { keyName: marker, roleFlag: 'ROLE_USER', description: '仅限隔离环境的视觉验收数据' })
  await result(await request.get('/management/user/getUserMenus', { headers }))
  const file = await request.post('/common/file/upload', { headers, multipart: {
    file: { name: `${marker}.png`, mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZAAAAABJRU5ErkJggg==', 'base64') },
  } })
  expect(file.ok()).toBe(true)
})

async function settled(page: Page) {
  await expect(page.locator('.el-loading-mask:visible')).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(async () => {
    const transitions = document.getAnimations().filter(animation => {
      const timing = animation.effect?.getComputedTiming()
      return animation.playState === 'running' && Number(timing?.endTime) <= 500
    })
    await Promise.all(transitions.map(animation => animation.finished.catch(() => undefined)))
  })
}

async function frame(page: Page, info: TestInfo, name: string) {
  await settled(page)
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const selectors = '.app-main > div, .el-dialog, .el-drawer, .el-dialog__body, .el-drawer__body, .el-picker-panel, .el-select-dropdown, .el-popover, .table-toolbar, .toolbar, .filters, .search-form, .el-form-item'
    return [...document.querySelectorAll<HTMLElement>(selectors)]
      .filter(el => el.checkVisibility())
      .filter(el => {
        // 表格允许自身横向滚动；屏幕外的表格编辑单元格不应误算为页面溢出。
        if (el.closest('.el-table')) return false
        const rect = el.getBoundingClientRect()
        const isOverlay = el.matches('.el-dialog, .el-drawer, .el-dialog__body, .el-drawer__body, .el-form-item, .toolbar, .filters')
        return rect.left < -1 || rect.right > width + 1 || (isOverlay && el.scrollWidth > el.clientWidth + 2)
      }).map(el => `${el.className}: ${Math.round(el.getBoundingClientRect().width)}/${el.scrollWidth}`)
  })
  expect.soft(overflow, `${name} 不应横向溢出`).toEqual([])
  await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true, animations: 'disabled' })
}

async function close(page: Page) {
  const top = page.getByRole('dialog').last()
  if (!await top.isVisible()) return
  const dialog = page.getByRole('dialog', { name: (await top.getAttribute('aria-label'))!, exact: true })
  const cancel = dialog.getByRole('button', { name: /^(取消|关闭|知道了)$/ }).last()
  if (await cancel.count()) await cancel.click()
  else await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
}

async function show(page: Page, info: TestInfo, button: Locator, name: string, validate = false) {
  await button.scrollIntoViewIfNeeded()
  await button.click()
  const dialog = page.getByRole('dialog').last()
  await expect(dialog).toBeVisible()
  await frame(page, info, name)
  const select = dialog.locator('.el-select__wrapper:not(.is-disabled)').first()
  if (await select.count()) {
    await select.click()
    await expect(page.locator('.el-select-dropdown:visible').first()).toBeVisible()
    await frame(page, info, `${name}-select`)
    await page.keyboard.press('Escape')
  }
  const date = dialog.locator('.el-date-editor input').first()
  if (await date.count()) {
    await date.click()
    await expect(page.locator('.el-picker-panel:visible').first()).toBeVisible()
    await frame(page, info, `${name}-date`)
    await page.keyboard.press('Escape')
  }
  if (validate) {
    const submit = dialog.locator('button:visible').filter({ hasText: /^(保存|确定|保存全部|创建账号)$/ }).last()
    await submit.click()
    await expect(dialog.locator('.el-form-item__error').first()).toBeVisible()
    await frame(page, info, `${name}-validation`)
  }
  const body = dialog.locator('.el-dialog__body, .el-drawer__body').first()
  if (await body.count() && await body.evaluate(el => el.scrollHeight > el.clientHeight + 30)) {
    const hasMain = await page.locator('.app-main').count()
    const previous = hasMain ? await page.locator('.app-main').evaluate(el => el.scrollTop) : 0
    await body.evaluate(el => { el.scrollTop = 0 })
    await body.hover()
    await page.mouse.wheel(0, 4000)
    await expect.poll(() => body.evaluate(el => el.scrollTop)).toBeGreaterThan(20)
    await frame(page, info, `${name}-bottom`)
    if (await page.locator('.app-main').count()) expect(await page.locator('.app-main').evaluate(el => el.scrollTop)).toBe(previous)
  }
  const footer = dialog.locator('.el-dialog__footer, .el-drawer__footer').first()
  if (await footer.count()) await expect(footer).toBeInViewport()
  await close(page)
}

for (const viewport of [{ width: 320, height: 740 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 1000 }]) {
  for (const theme of ['light', 'dark']) {
    test(`${theme} ${viewport.width}px 全页表格、表单与交互`, async ({ page }, info) => {
      test.setTimeout(12 * 60_000)
      await page.setViewportSize(viewport)
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      await page.addInitScript(mode => localStorage.setItem('preferences', JSON.stringify({ theme: mode, enableAnimation: false })), theme)
      await page.goto('/login')
      await expect(page.getByRole('button', { name: '登录', exact: true })).toBeEnabled()
      await expect(page.locator('.el-form-item__error')).toHaveCount(0)
      await frame(page, info, '00-login')
      if (await page.getByRole('button', { name: '还没有账号？立即注册' }).count()) {
        await show(page, info, page.getByRole('button', { name: '还没有账号？立即注册' }), '00-registration', true)
      }
      if (tenancy) await page.getByRole('textbox', { name: '企业编码' }).fill('PLATFORM')
      await page.getByRole('textbox', { name: '用户名' }).fill('admin')
      await page.getByLabel('密码', { exact: true }).fill(process.env.CORE_ADMIN_PASSWORD!)
      await page.getByRole('button', { name: '登录', exact: true }).click()
      await expect(page).toHaveURL(/\/home$/)

      for (const [path, label] of views) {
        if (!tenancy && path === '/tenant-management') continue
        try {
          await test.step(`${path} ${label}`, async () => {
          await page.goto(path)
          await settled(page)
          await expect(page.locator('.app-main')).toBeVisible()
          await frame(page, info, `page-${path.slice(1)}`)
          // 每一个可横向滚动的表格均检查真实滚轮和末尾操作列可达。
          const tables = page.locator('.app-main .el-table:visible')
          for (let index = 0; index < await tables.count(); index++) {
            const table = tables.nth(index)
            if (viewport.width <= 768) {
              const fixed = table.locator('.el-table-fixed-column--right').first()
              if (await fixed.count()) await expect(fixed).toHaveCSS('position', 'static')
            }
            const wrap = table.locator('.el-scrollbar__wrap').first()
            if (await wrap.count() && await wrap.evaluate(el => el.scrollWidth > el.clientWidth + 30)) {
              await table.scrollIntoViewIfNeeded()
              await table.hover()
              const left = await wrap.evaluate(el => el.scrollLeft)
              await page.mouse.wheel(400, 0)
              await expect.poll(() => wrap.evaluate(el => el.scrollLeft)).toBeGreaterThan(left)
              const action = table.getByRole('button', { name: /编辑|详情|设置权限|变更记录|查看/ }).first()
              if (await action.count()) {
                await action.scrollIntoViewIfNeeded()
                await expect(action).toBeInViewport()
              }
            }
          }
          const create: Record<string, string> = {
            '/user': '新增', '/role': '新增', '/dept': '新增部门', '/menu': '新增菜单',
            '/tenant-management': '新增租户', '/api-key': '新增密钥', '/config': '新增配置',
            '/upload-config': '新增配置', '/social-provider': '新增登录平台',
          }
          if (create[path]) await show(page, info, page.getByRole('button', { name: create[path], exact: true }).first(), `create-${path.slice(1)}`, true)
          if (path === '/user') {
            await show(page, info, page.getByRole('button', { name: '编辑', exact: true }).first(), 'edit-user')
            await show(page, info, page.getByRole('button', { name: '重置密码', exact: true }).first(), 'reset-password', true)
            const invitation = page.getByRole('button', { name: '邀请成员', exact: true })
            if (await invitation.count()) await show(page, info, invitation, 'invite-member')
          }
          if (path === '/role') {
            const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: marker, exact: true }) })
            await show(page, info, row.getByRole('button', { name: '编辑', exact: true }), 'edit-role')
            await show(page, info, row.getByRole('button', { name: '分配菜单', exact: true }), 'role-menu')
          }
          if (path === '/user-menu') {
            await page.getByRole('button', { name: new RegExp(marker) }).click()
            await frame(page, info, 'authorization-selected')
            const checkbox = page.locator('.menu-auth-card .el-tree-node .el-checkbox').first()
            await checkbox.click()
            await page.getByRole('button', { name: '保存授权', exact: true }).click()
            await frame(page, info, 'authorization-diff')
            const date = page.getByRole('dialog').locator('.el-date-editor input').first()
            await date.click()
            await frame(page, info, 'authorization-date')
            await page.keyboard.press('Escape')
            await close(page)
            await page.locator('.user-list-card').getByText('用户', { exact: true }).click()
            await frame(page, info, 'authorization-users')
          }
          if (path === '/menu') {
            await page.getByRole('button', { name: '新增菜单', exact: true }).click()
            const editor = page.getByRole('dialog', { name: '新增菜单', exact: true })
            for (const type of ['目录', '菜单', '按钮']) {
              await editor.getByText(type, { exact: true }).first().click()
              await frame(page, info, `menu-type-${type}`)
            }
            await editor.getByText('菜单', { exact: true }).first().click()
            await editor.getByRole('textbox', { name: '选择菜单图标', exact: true }).click()
            await page.getByRole('textbox', { name: '搜索菜单图标' }).fill('user')
            await frame(page, info, 'menu-icons')
            await page.getByRole('button', { name: /选择图标/ }).first().click()
            await editor.getByRole('button', { name: /^已绑定/ }).click()
            await page.getByRole('textbox', { name: '搜索接口' }).fill('通知')
            await frame(page, info, 'menu-api-picker')
            await close(page)
            await close(page)
          }
          if (['/config', '/social-provider', '/upload-config', '/dept', '/api-key'].includes(path)) {
            await show(page, info, page.getByRole('button', { name: '编辑', exact: true }).first(), `edit-${path.slice(1)}`)
          }
          if (path === '/api-config') {
            await show(page, info, page.getByRole('button', { name: '设置权限', exact: true }).first(), 'api-permission')
            await page.getByRole('button', { name: '变更记录', exact: true }).first().click()
            await frame(page, info, 'api-history')
            await page.getByRole('tab', { name: '当前定义', exact: true }).click()
            await frame(page, info, 'api-definition')
            await close(page)
          }
          if (path === '/dict') {
            const type = page.locator('.dict-page__left')
            await show(page, info, type.getByRole('button', { name: '新增', exact: true }), 'create-dict-type', true)
            await type.locator('.el-table__row').first().click()
            await frame(page, info, 'dict-selected')
            const data = page.locator('.dict-page__right')
            await show(page, info, data.getByRole('button', { name: '新增', exact: true }), 'create-dict-data', true)
            await show(page, info, type.getByRole('button', { name: '编辑', exact: true }).first(), 'edit-dict-type')
            await show(page, info, data.getByRole('button', { name: '编辑', exact: true }).first(), 'edit-dict-data')
          }
          if (path === '/operation-log') await show(page, info, page.getByRole('button', { name: '详情', exact: true }).first(), 'operation-detail')
          if (path === '/files') await show(page, info, page.getByRole('button', { name: '预览', exact: true }).first(), 'file-preview')
          if (path === '/password') {
            await page.locator('.app-main').getByRole('button', { name: '确认修改', exact: true }).click()
            await expect(page.locator('.el-form-item__error').first()).toBeVisible()
            await frame(page, info, 'password-validation')
          }
          if (path === '/notify-maintenance') {
            await show(page, info, page.getByRole('button', { name: '新增通知', exact: true }), 'create-notification', true)
            await page.getByRole('button', { name: /编辑通知配置/ }).first().click()
            for (const channel of ['站内信', '邮件', '短信']) {
              await page.getByRole('dialog').getByRole('tab', { name: channel, exact: true }).click()
              await frame(page, info, `notification-${channel}`)
            }
            await close(page)
            await page.getByRole('tab', { name: '渠道账户', exact: true }).click()
            await frame(page, info, 'channel-accounts')
            await page.getByRole('button', { name: '新增账户', exact: true }).click()
            await frame(page, info, 'create-email-account')
            await page.getByRole('dialog').getByText('短信', { exact: true }).click()
            await frame(page, info, 'create-sms-account')
            await page.getByRole('dialog').getByRole('button', { name: '保存', exact: true }).click()
            await expect(page.getByRole('dialog').locator('.el-form-item__error').first()).toBeVisible()
            await frame(page, info, 'create-sms-account-validation')
            await close(page)
            await show(page, info, page.getByRole('button', { name: /编辑渠道账户/ }).first(), 'edit-channel-account')
            await show(page, info, page.getByRole('button', { name: /测试渠道账户/ }).first(), 'test-channel-account')
            await page.getByRole('tab', { name: '投递日志', exact: true }).click()
            await frame(page, info, 'delivery-logs')
          }
          if (path === '/nacos-monitor') for (const tab of ['配置列表', '集群状态']) {
            await page.getByRole('tab', { name: tab, exact: true }).click()
            await frame(page, info, `nacos-${tab}`)
          }
          })
        } catch (error) {
          expect.soft(error, `${path} ${label} 的交互应可完成`).toBeUndefined()
        }
      }
      expect(errors, '所有页面不得出现未处理的 JavaScript 错误').toEqual([])
    })
  }
}
