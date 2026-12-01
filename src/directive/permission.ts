import type { App, DirectiveBinding } from 'vue'
import { watch } from 'vue'
import { useUserStore } from '@/stores'
import router from '@/router'

/**
 * 递归查找菜单树中匹配 pagePath 的菜单节点
 */
function findMenuByPagePath(menus: any[], pagePath: string): any | null {
  for (const m of menus) {
    if (m.pagePath === pagePath || m.page_path === pagePath) return m
    if (m.children?.length) {
      const found = findMenuByPagePath(m.children, pagePath)
      if (found) return found
    }
  }
  return null
}

/**
 * 递归检查菜单树中是否有指定 buttonType 的按钮（全局搜索）
 */
function matchesPermission(menu: any, permission: string): boolean {
  return permission.includes(':') ? menu.perms === permission : menu.buttonType === permission
}

function hasPermissionInTree(menus: any[], permission: string): boolean {
  for (const menu of menus) {
    if (menu.menuType === 'F' && matchesPermission(menu, permission)) return true
    if (menu.children?.length && hasPermissionInTree(menu.children, permission)) return true
  }
  return false
}

/**
 * 获取当前路由对应的 pagePath
 */
function getCurrentPagePath(): string {
  const route = router.currentRoute.value
  return (route.meta?.pagePath as string) || (route.name as string) || ''
}

// 待处理元素队列（menus 异步加载前挂载的元素）
const pendingElements = new Map<HTMLElement, { perms?: string[], roles?: string[] }>()
let watcherStarted = false

/**
 * 启动 reactive watcher：menus 加载完成后自动重新检查
 */
function startMenuWatcher() {
  if (watcherStarted) return
  watcherStarted = true
  const userStore = useUserStore()
  watch(() => userStore.menus, (menus) => {
    if (!menus?.length || pendingElements.size === 0) return
    for (const [el, binding] of pendingElements) {
      if (!el.parentNode) { pendingElements.delete(el); continue }
      if (binding.perms) doCheck(el, binding.perms, 'perm')
      if (binding.roles) doCheck(el, binding.roles, 'role')
      pendingElements.delete(el)
    }
  }, { immediate: true })
}

/**
 * 核心检查逻辑
 */
function doCheck(el: HTMLElement, value: string[], type: 'perm' | 'role') {
  if (!value?.length) return
  const userStore = useUserStore()

  if (type === 'perm') {
    // 按菜单树中的按钮类型判断
    const menus = userStore.menus
    if (menus?.length) {
      // 先找当前页面菜单，检查其子按钮
      const pagePath = getCurrentPagePath()
      const currentMenu = findMenuByPagePath(menus, pagePath)
      if (currentMenu) {
        const hasAccess = value.some(bt => {
          // 当前菜单的直接子按钮
          if (currentMenu.menuType === 'F' && matchesPermission(currentMenu, bt)) return true
          return currentMenu.children?.some(
            (c: any) => c.menuType === 'F' && matchesPermission(c, bt)
          )
        })
        if (!hasAccess) el.parentNode?.removeChild(el)
        return
      }
      // fallback：全局搜索（页面菜单未匹配到时）
      if (!value.some(permission => hasPermissionInTree(menus, permission))) {
        el.parentNode?.removeChild(el)
      }
      return
    }

    // 3. menus 未加载，暂存等待
    startMenuWatcher()
    pendingElements.set(el, { ...pendingElements.get(el), perms: value })
  } else {
    const roles = userStore.roles || []
    if (!value.some(r => roles.includes(r))) {
      el.parentNode?.removeChild(el)
    }
  }
}

/**
 * v-hasPermi="['add']"  — 按菜单树中的按钮类型判断权限
 * v-hasRole="['ROLE_ADMIN']"  — 按角色判断权限
 */
export function setupPermissionDirectives(app: App) {
  app.directive('hasPermi', {
    mounted(el: HTMLElement, binding: DirectiveBinding) {
      doCheck(el, binding.value, 'perm')
    }
  })

  app.directive('hasRole', {
    mounted(el: HTMLElement, binding: DirectiveBinding) {
      doCheck(el, binding.value, 'role')
    }
  })
}
