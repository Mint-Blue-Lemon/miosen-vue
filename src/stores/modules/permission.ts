import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { RouteRecordRaw } from 'vue-router'
import {
  getMenuPagePath,
  isAccessibleMenuNode,
  type MenuTreeNode,
  type MenuAccessOptions,
} from '@/router/menuTree'
import {
  normalizeViewPath,
  resolveViewComponent,
} from '@/router/viewResolver'

/**
 * 将带有 path 和 pagePath 的菜单项转换为 RouteRecordRaw。
 */
function menuToRoute(menu: MenuTreeNode): RouteRecordRaw | null {
  const path = menu.path
  const name = menu.name
  const rawPagePath = getMenuPagePath(menu)

  if (typeof path !== 'string' || !path || !rawPagePath) return null

  const pagePath = normalizeViewPath(rawPagePath)
  const routePath = path.replace(/^\/+/, '')

  const componentLoader = resolveViewComponent(pagePath)
  if (!componentLoader) {
    console.warn(
      `[router] 菜单「${String(name || '')}」(${String(menu.id || menu.menuId || '')}) ` +
      `的 pagePath「${pagePath}」未匹配到视图组件，已跳过该路由`,
    )
    return null
  }

  return {
    path: routePath,
    name: `DynamicMenu:${menu.id || menu.menuId || routePath}`,
    component: componentLoader,
    meta: { title: String(name || ''), pagePath, noCache: Number(menu.isCache) === 1 },
  }
}

/**
 * 递归将后端菜单树转换为扁平的 RouteRecordRaw 子路由列表。
 * 按钮类型菜单（menuType='F'）只用于权限控制，不生成页面路由。
 * 只要菜单同时存在 path 和 pagePath，就生成页面路由，即使它还有子菜单。
 */
export function convertMenusToRoutes(
  menus: MenuTreeNode[],
  options: MenuAccessOptions = { includeHidden: true },
): RouteRecordRaw[] {
  const routes: RouteRecordRaw[] = []

  for (const menu of menus) {
    if (!isAccessibleMenuNode(menu, {
      includeHidden: options.includeHidden ?? true,
    })) continue

    // 只要菜单同时存在 path 和 pagePath，就生成页面路由。
    const route = menuToRoute(menu)
    if (route) {
      routes.push(route)
    }

    // 继续递归处理子菜单。
    if (menu.children && menu.children.length > 0) {
      const childRoutes = convertMenusToRoutes(menu.children, options)
      routes.push(...childRoutes)
    }
  }

  return routes
}

export const usePermissionStore = defineStore('permission', () => {
  const routes = ref<RouteRecordRaw[]>([])
  const addRoutes = ref<RouteRecordRaw[]>([])
  const generatedTenantEnabled = ref<boolean | null>(null)

  /**
   * 根据后端菜单树生成动态路由。
   * 返回的 RouteRecordRaw 列表由调用方通过 router.addRoute() 注册。
   */
  async function generateRoutes(menus: MenuTreeNode[]): Promise<RouteRecordRaw[]> {
    // 后端已经返回当前用户的有效菜单，前端只负责将页面菜单转换为路由。
    const menuChildren = convertMenusToRoutes(menus)

    addRoutes.value = menuChildren
    return menuChildren
  }

  /**
   * 清理动态路由。
   */
  function resetRoutes() {
    routes.value = []
    addRoutes.value = []
    generatedTenantEnabled.value = null
  }

  function setGeneratedTenantEnabled(enabled: boolean) {
    generatedTenantEnabled.value = enabled
  }

  return {
    routes,
    addRoutes,
    generatedTenantEnabled,
    generateRoutes,
    setGeneratedTenantEnabled,
    resetRoutes,
  }
})
