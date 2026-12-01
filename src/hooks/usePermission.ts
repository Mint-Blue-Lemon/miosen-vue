import { useUserStore } from '@/stores'
import { useRoute } from 'vue-router'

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
 * 递归检查菜单树中是否有指定 buttonType 的按钮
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
 * 按按钮类型检查权限
 * 用法: v-if="hasPermi(['add'])" 或 v-if="hasPermi(['edit', 'delete'])"
 *
 * 逻辑: 根据当前路由的 pagePath 找到对应菜单，检查其下是否有指定 buttonType 的按钮
 */
export function usePermission() {
  const userStore = useUserStore()
  // useRoute 依赖 setup 上下文，必须在组合式函数入口处获取，不能在 hasPermi 被异步调用时再取。
  const route = useRoute()

  function hasPermi(buttonTypes: string[]): boolean {
    if (!buttonTypes?.length) return true

    const menus = userStore.menus || []
    if (!menus.length) return false

    const pagePath = (route.meta?.pagePath as string) || (route.name as string) || ''

    // 先找当前页面菜单，检查其子按钮
    if (pagePath) {
      const currentMenu = findMenuByPagePath(menus, pagePath)
      if (currentMenu) {
        return buttonTypes.some(bt =>
          currentMenu.children?.some(
            (c: any) => c.menuType === 'F' && matchesPermission(c, bt)
          )
        )
      }
    }

    // fallback：全局搜索
    return buttonTypes.some(permission => hasPermissionInTree(menus, permission))
  }

  function hasRole(roles: string[]): boolean {
    if (!roles?.length) return true
    const roleList = userStore.roles || []
    return roles.some(r => roleList.includes(r))
  }

  return { hasPermi, hasRole }
}
