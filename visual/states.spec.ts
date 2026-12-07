import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { installAppearanceFixtures, menu } from './fixtures'

async function capture(page: Page, info: TestInfo, name: string) {
  await expect(page.locator('.el-loading-mask:visible')).toHaveCount(0)
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(document.getAnimations().filter(animation => {
      const time = Number(animation.effect?.getComputedTiming().endTime)
      return animation.playState === 'running' && time <= 500
    }).map(animation => animation.finished.catch(() => undefined)))
  })
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    return [...document.querySelectorAll<HTMLElement>('.app-main > div, .el-dialog, .el-drawer, .el-dialog__body, .el-drawer__body, .toolbar, .filters, .el-form-item')]
      .filter(el => el.checkVisibility() && !el.closest('.el-table'))
      .filter(el => {
        const rect = el.getBoundingClientRect()
        return rect.left < -1 || rect.right > width + 1
          || (el.matches('.el-dialog, .el-drawer, .toolbar, .filters, .el-form-item') && el.scrollWidth > el.clientWidth + 2)
      }).map(el => el.className)
  })
  expect(overflow, name).toEqual([])
  await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true, animations: 'disabled' })
}

for (const theme of ['light', 'dark']) {
  test(`${theme} 操作日志长内容与标签可读（隔离响应）`, async ({ page }, info) => {
    const verify = await installAppearanceFixtures(page, { theme, enableAnimation: false }, { menus: [
      menu(85, '操作日志', '/operation-log', 'log/operation'),
    ] })
    await page.route(url => url.pathname === '/management/operLog', route => route.fulfill({ json: { code: 200, data: {
      total: 1, records: [{ id: 9401, title: '参数维护', businessType: 'UPDATE', requestMethod: 'POST',
        operName: 'visual', operIp: '192.0.2.30', status: 0, operTime: '2026-12-07 09:00:00',
        operUrl: `/management/config/${'long-request-segment-'.repeat(8)}`,
        operParam: JSON.stringify({ value: '用于检查长请求参数在窄屏详情中换行。'.repeat(16) }),
        jsonResult: JSON.stringify({ code: 200, data: '保存成功' }),
      }],
    } } }))
    await page.route(url => /^\/management\/dict\/data\/type\/sys_oper_(type|status)$/.test(url.pathname), route => {
      const data = new URL(route.request().url()).pathname.endsWith('sys_oper_type')
        ? [{ value: 'UPDATE', label: '修改' }]
        : [{ value: '0', label: '成功', listClass: 'success' }]
      return route.fulfill({ json: { code: 200, data } })
    })
    await page.goto('/operation-log')
    const detail = page.getByRole('button', { name: '详情', exact: true }).first()
    await detail.scrollIntoViewIfNeeded()
    await detail.click()
    const dialog = page.getByRole('dialog', { name: '操作日志详情', exact: true })
    await expect(dialog).toBeVisible()
    const labels = dialog.locator('.el-descriptions__label')
    for (const label of await labels.all()) {
      expect(await label.evaluate(el => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return range.getClientRects().length
      }), await label.innerText()).toBe(1)
    }
    expect(await dialog.locator('.el-descriptions').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    await capture(page, info, 'operation-long-detail')
    verify()
  })

  test(`${theme} 监控详情、统计与失败恢复（隔离响应）`, async ({ page }, info) => {
    const verify = await installAppearanceFixtures(page, { theme, enableAnimation: false }, { menus: [
      menu(81, 'Nacos 监控', '/nacos-monitor', 'monitor/nacos'),
      menu(82, '服务监控', '/server-monitor', 'monitor/server'),
    ] })
    const service = { name: 'miosen-system', groupName: 'DEFAULT_GROUP', clusterCount: 1, ipCount: 2, healthyInstanceCount: 1 }
    const instance = { instanceId: 'visual-1', ip: '192.0.2.10', port: 9091, weight: 1, healthy: true, enabled: true, ephemeral: true, clusterName: 'DEFAULT', metadata: { version: '1.0.0' } }
    const paged = (pageItems: unknown[]) => ({ totalCount: pageItems.length, pageNumber: 1, pagesAvailable: 1, pageItems })
    let failServices = true
    await page.route('**/management/monitor/**', async route => {
      const path = new URL(route.request().url()).pathname
      let data: unknown
      if (path.endsWith('/nacos/services') && failServices) {
        failServices = false
        return route.fulfill({ json: { code: 500, msg: '视觉验收：注册中心暂时不可用' } })
      }
      if (path.endsWith('/nacos/services')) data = paged([service])
      else if (path.endsWith('/nacos/service/detail')) data = { ...service, serviceName: service.name, namespaceId: 'public', protectThreshold: 0.5, ephemeral: true, metadata: { description: '用于视觉验收的服务详情', version: '1.0.0' } }
      else if (path.endsWith('/nacos/service/instances')) data = paged([instance, { ...instance, instanceId: 'visual-2', ip: '192.0.2.11', healthy: false }])
      else if (path.endsWith('/nacos/configs')) data = paged([{ id: 'visual-config', dataId: 'miosen-common.yml', groupName: 'DEFAULT_GROUP', namespaceId: 'public', appName: 'miosen-system', type: 'yaml' }])
      else if (path.endsWith('/nacos/cluster')) data = [{ address: '192.0.2.20:8848', ip: '192.0.2.20', port: 8848, state: 'UP', extendInfo: { version: '3.1.0', lastRefreshTime: 1796601600000 } }]
      else if (path.endsWith('/server')) data = { jvm: { name: 'OpenJDK', version: '21', startTime: 1796601600000, uptime: 3600000 }, memory: { heapUsed: 128000000, heapMax: 512000000, heapUsedPercent: 25 }, thread: { count: 35, daemonCount: 20 }, system: { availableProcessors: 4 }, os: { name: 'Linux', arch: 'amd64', systemCpuLoad: 0.3, totalPhysicalMemory: 4096000000, freePhysicalMemory: 2048000000 } }
      else if (path.endsWith('/server/services')) data = { available: true, total: 1, services: [{ serviceName: service.name, ...service, instanceCount: 2, enabledInstanceCount: 2, status: 'DEGRADED' }] }
      else if (path.endsWith('/server/services/miosen-system/instances')) data = { available: true, total: 1, instances: [{ ...instance, actuator: { status: 'UP', message: '可访问' } }] }
      else return route.fallback()
      await route.fulfill({ json: { code: 200, data } })
    })
    await page.goto('/nacos-monitor')
    await expect(page.getByText('视觉验收：注册中心暂时不可用', { exact: true }).first()).toBeVisible()
    await capture(page, info, 'monitor-error')
    await page.getByRole('button', { name: '刷新服务列表', exact: true }).click()
    await expect(page.getByRole('cell', { name: service.name, exact: true })).toBeVisible()
    await capture(page, info, 'nacos-services')
    const detail = page.getByRole('button', { name: '查看服务详情', exact: true })
    await detail.scrollIntoViewIfNeeded()
    await detail.click()
    await expect(page.getByRole('dialog').getByText('public', { exact: true })).toBeVisible()
    await capture(page, info, 'nacos-service-detail')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).not.toBeVisible()
    for (const tab of ['配置列表', '集群状态']) {
      await page.getByRole('tab', { name: tab, exact: true }).click()
      await capture(page, info, `nacos-${tab}`)
    }
    await page.goto('/server-monitor')
    await expect(page.getByRole('cell', { name: service.name, exact: true })).toBeVisible()
    await capture(page, info, 'server-instances')
    const instances = page.getByRole('button', { name: '查看实例详情', exact: true })
    await instances.scrollIntoViewIfNeeded()
    await instances.click()
    await expect(page.getByRole('dialog').getByRole('cell', { name: instance.ip, exact: true })).toBeVisible()
    await capture(page, info, 'server-instance-detail')
    verify()
  })

  test(`${theme} 投递详情、重试确认和通知阅读（隔离响应）`, async ({ page }, info) => {
    const notificationMenu = menu(84, '我的通知', '/notification', 'notification/index')
    notificationMenu.children.push({ id: 8499, menuType: 'F', buttonType: 'markRead', status: 0 })
    const verify = await installAppearanceFixtures(page, { theme, enableAnimation: false }, { menus: [
      menu(83, '通知维护', '/notify-maintenance', 'messaging/NotifyMaintenance'), notificationMenu,
    ] })
    const delivery = { id: 9201, configCode: 'VISUAL_NOTICE', channel: 'email', recipient: 'member@example.test', title: '验收通知', content: '通知内容\n第二行内容', status: 'FAILED', attemptCount: 1, maxAttempts: 3, lastErrorCode: 'SMTP_TEMPORARY_FAILURE', lastErrorMessage: '测试渠道临时不可用，请稍后重试', businessKey: 'visual-only', createTime: '2026-12-07 09:00:00' }
    const notice = { id: 9301, title: '视觉验收通知', content: '通知正文，用于验证详情显示与已读状态。'.repeat(8), type: '1', isRead: 0, createTime: '2026-12-07 09:00:00' }
    await page.route('**/messaging/**', async route => {
      const path = new URL(route.request().url()).pathname
      let data: unknown
      if (path.endsWith('/notify/config/page')) data = { records: [], total: 0 }
      else if (path.endsWith('/notify/delivery/page')) data = { records: [delivery], total: 1 }
      else if (path.endsWith('/notify/delivery/9201')) data = delivery
      else if (path.endsWith('/notification/unread/count')) data = notice.isRead ? 0 : 1
      else if (path.endsWith('/notification/list')) data = { records: [notice], total: 1 }
      else if (path.endsWith('/notification/read/9301')) { notice.isRead = 1; data = true }
      else return route.fallback()
      await route.fulfill({ json: { code: 200, data } })
    })
    await page.route('**/management/dict/data/type/**', route => {
      const type = new URL(route.request().url()).pathname.split('/').pop()
      const dictionaries: Record<string, unknown[]> = {
        notify_channel: [{ value: 'email', label: '邮件' }, { value: 'sms', label: '短信' }],
        notify_delivery_status: [{ value: 'FAILED', label: '失败', listClass: 'danger' }],
        sys_read_status: [{ value: '0', label: '未读', listClass: 'warning' }, { value: '1', label: '已读', listClass: 'info' }],
        sys_notice_type: [{ value: '1', label: '系统通知', listClass: 'primary' }],
      }
      return route.fulfill({ json: { code: 200, data: dictionaries[type || ''] || [] } })
    })
    await page.goto('/notify-maintenance')
    await page.getByRole('tab', { name: '投递日志', exact: true }).click()
    await expect(page.getByRole('cell', { name: 'VISUAL_NOTICE', exact: true })).toBeVisible()
    await capture(page, info, 'delivery-table')
    const view = page.getByRole('button', { name: '查看投递记录 9201' })
    await view.scrollIntoViewIfNeeded()
    await view.click()
    await expect(page.getByRole('dialog').getByText(delivery.lastErrorMessage, { exact: false })).toBeVisible()
    await capture(page, info, 'delivery-detail')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).not.toBeVisible()
    const retry = page.getByRole('button', { name: '重新投递记录 9201' })
    await retry.scrollIntoViewIfNeeded()
    await retry.click()
    const confirmation = page.getByRole('dialog', { name: '重新投递', exact: true })
    await capture(page, info, 'delivery-retry-confirm')
    await confirmation.getByRole('button', { name: '取消', exact: true }).click()
    await page.goto('/notification')
    await expect(page.getByRole('button', { name: '查看通知：视觉验收通知', exact: true })).toBeVisible()
    await capture(page, info, 'notification-list')
    const read = page.getByRole('button', { name: '查看通知：视觉验收通知', exact: true })
    await read.scrollIntoViewIfNeeded()
    await read.click()
    await expect.poll(() => notice.isRead).toBe(1)
    await capture(page, info, 'notification-detail')
    verify()
  })

  test(`${theme} 企业邀请的失败恢复与成功回显（隔离响应）`, async ({ page }, info) => {
    const verify = await installAppearanceFixtures(page, { theme, enableAnimation: false }, {
      account: { roleFlags: ['ROLE_TENANT_ADMIN'], tenantId: 901 },
      loginConfig: { tenantEnabled: true, invitationEnabled: true },
    })
    let failInvite = true
    let failDepartments = false
    await page.route('**/management/dept/tree', async route => {
      if (!failDepartments) return route.fallback()
      failDepartments = false
      return route.fulfill({ json: { code: 500, msg: '视觉验收：部门暂不可用' } })
    })
    await page.route('**/management/social/invitations', route => {
      if (failInvite) {
        failInvite = false
        return route.fulfill({ json: { code: 500, msg: '视觉验收：邀请码暂时无法创建' } })
      }
      return route.fulfill({ json: { code: 200, data: { invitationCode: 'VISUAL-INVITATION-ONLY' } } })
    })
    await page.goto('/user')
    await expect(page.getByRole('button', { name: '邀请成员', exact: true })).toBeVisible()
    await expect(page.locator('.el-loading-mask:visible')).toHaveCount(0)
    failDepartments = true
    await page.getByRole('button', { name: '邀请成员', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '邀请企业成员', exact: true })
    await expect(dialog.getByText('视觉验收：部门暂不可用', { exact: true })).toBeVisible()
    await expect(dialog.getByRole('button', { name: '创建邀请码', exact: true })).toBeDisabled()
    await capture(page, info, 'invitation-department-error')
    await dialog.getByRole('button', { name: '重新加载部门', exact: true }).click()
    await expect(dialog.getByRole('button', { name: '创建邀请码', exact: true })).toBeEnabled()
    await capture(page, info, 'invitation-form')
    await dialog.getByRole('button', { name: '创建邀请码', exact: true }).click()
    await expect(dialog.getByText('视觉验收：邀请码暂时无法创建', { exact: true })).toBeVisible()
    await capture(page, info, 'invitation-create-error')
    await dialog.getByRole('button', { name: '创建邀请码', exact: true }).click()
    await expect(dialog.getByText('邀请码已创建', { exact: true })).toBeVisible()
    await expect(dialog.getByRole('button', { name: '创建邀请码', exact: true })).toHaveCount(0)
    await expect(dialog.locator('input[readonly]').last()).toHaveValue('VISUAL-INVITATION-ONLY')
    await capture(page, info, 'invitation-created')
    verify()
  })
}
