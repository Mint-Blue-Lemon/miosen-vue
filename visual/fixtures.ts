import { expect, type Page } from '@playwright/test'

const buttons = ['add', 'edit', 'delete', 'import', 'export', 'resetPwd', 'refresh']
export function menu(id: number, name: string, path: string, pagePath: string) {
  return { id, name, path, pagePath, menuType: 'C', status: 0, visible: 0,
    children: buttons.map((buttonType, index) => ({ id: id * 100 + index, menuType: 'F', buttonType, status: 0 })) }
}
const menus = [
  { id: 1, name: '组织与权限', menuType: 'M', path: '/organization', children: [
    menu(11, '用户管理', '/user', 'user/index'),
    menu(12, '部门管理', '/dept', 'user/dept'),
    menu(13, '角色管理', '/role', 'user/role'),
    menu(14, '菜单管理', '/menu', 'user/menu'),
  ] },
  { id: 2, name: '系统维护', menuType: 'M', path: '/system', children: [
    menu(21, '系统配置', '/config', 'system/config'),
    menu(22, '字典管理', '/dict', 'system/dict'),
  ] },
]
const user = { id: 9001, username: 'visual_admin', nickname: '外观验收', roleFlags: ['ROLE_ADMIN'], deptIds: [901], avatarUrl: '' }
const records = [
  { id: 9001, username: 'visual_admin', nickname: '演示管理员', role: 'ROLE_ADMIN', email: 'admin@example.test', deptIds: [901], gender: '男' },
  { id: 9002, username: 'visual_member', nickname: '演示成员', role: 'ROLE_USER', email: 'member@example.test', deptIds: [901], gender: '女' },
  { id: 9003, username: 'visual_manager', nickname: '演示企业管理员', role: 'ROLE_TENANT_ADMIN', email: 'team@example.test', deptIds: [901] },
].map(row => ({ ...row, phone: '', createTime: '2026-12-06 09:00:00', status: 0 }))

export async function installAppearanceFixtures(page: Page, preferences: Record<string, unknown>, options: {
  menus?: Record<string, unknown>[]
  account?: Record<string, unknown>
  loginConfig?: Record<string, unknown>
} = {}) {
  const unexpected: string[] = []
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(({ prefs, account }) => {
    if (!localStorage.getItem('preferences')) localStorage.setItem('preferences', JSON.stringify(prefs))
    localStorage.setItem('user', JSON.stringify({ ...account, token: 'appearance-fixture-only' }))
  }, { prefs: preferences, account: { ...user, ...options.account } })
  await page.route(url => /^\/(management|common|messaging)\//.test(url.pathname), async route => {
    const path = new URL(route.request().url()).pathname
    let data: unknown
    if (path === '/management/user/login') data = { tenantEnabled: false, registrationEnabled: false, ...options.loginConfig }
    else if (path === '/management/user/getLoginUser') data = { ...user, ...options.account }
    else if (path === '/management/user/getUserMenus') data = { menus: [...menus, ...options.menus || []] }
    else if (path === '/management/user/page') data = { records, total: records.length }
    else if (path === '/management/role') data = [ { id: 1, name: '超级管理员', flag: 'ROLE_ADMIN' }, { id: 2, name: '用户', flag: 'ROLE_USER' } ]
    else if (path === '/management/dept/tree') data = [{ id: 901, name: '演示工作室', children: [] }]
    else if (path === '/management/config/page') data = { records: [{ id: 9101, name: '工作台名称', key: 'site.name', value: 'Miosen Core', type: 'S', status: 0, remark: '外观测试专用数据' }], total: 1 }
    else if (path === '/management/dict/data/type/sys_config_type') data = [{ label: '系统配置', value: 'S', listClass: 'primary' }, { label: '业务配置', value: 'B', listClass: 'info' }]
    else if (path === '/management/dict/data/type/sys_common_status') data = [{ label: '正常', value: '0', listClass: 'success' }, { label: '停用', value: '1', listClass: 'info' }]
    else if (path === '/management/dict/data/type/sys_user_sex') data = [{ label: '男', value: '男' }, { label: '女', value: '女' }]
    else if (path === '/messaging/notification/unread/count') data = 0
    else if (path === '/messaging/notification/list') data = { records: [], total: 0 }
    else if (path === '/management/export/my-tasks') data = []
    else if (path === '/management/config' && route.request().method() === 'POST') data = true
    else {
      unexpected.push(`${route.request().method()} ${path}`)
      await route.fulfill({ status: 500, json: { code: 500, msg: '外观测试缺少接口数据' } })
      return
    }
    await route.fulfill({ json: { code: 200, data } })
  })
  return () => {
    expect(unexpected, '全部业务请求必须由隔离数据响应').toEqual([])
    expect(errors, '页面不得产生未处理异常').toEqual([])
  }
}
