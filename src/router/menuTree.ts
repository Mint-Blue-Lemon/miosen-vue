export interface MenuTreeNode {
  [key: string]: unknown
  id?: string | number
  menuId?: string | number
  name?: string
  path?: string
  pagePath?: string
  page_path?: string
  menuType?: string
  menu_type?: string
  icon?: string
  visible?: string | number
  status?: string | number
  alwaysShow?: string | number
  isCache?: string | number
  children?: MenuTreeNode[]
}

export interface MenuAccessOptions {
  includeHidden?: boolean
}

export function getMenuType(menu: MenuTreeNode): string {
  const menuType = menu.menuType ?? menu.menu_type
  return typeof menuType === 'string' ? menuType.trim().toUpperCase() : ''
}

export function getMenuPagePath(menu: MenuTreeNode): string | undefined {
  const pagePath = menu.pagePath ?? menu.page_path
  return typeof pagePath === 'string' ? pagePath : undefined
}

export function getMenuRoutePath(menu: MenuTreeNode): string | undefined {
  if (typeof menu.path !== 'string') return undefined

  const path = menu.path.trim()
  if (!path) return undefined

  return `/${path.replace(/^\/+/, '')}`
}

export function isAccessibleMenuNode(
  menu: MenuTreeNode,
  options: MenuAccessOptions = {},
): boolean {
  if (getMenuType(menu) === 'F') return false
  if (Number(menu.status) === 1) return false
  if (!options.includeHidden && Number(menu.visible) === 1) return false
  return true
}

/**
 * 根据后端菜单数据构建侧边栏树。
 *
 * 页面菜单可以包含子页面。递归侧边栏渲染器会同时保留父页面路由和子页面层级。
 */
export function buildNavigationMenuTree(
  menus: MenuTreeNode[],
  options: MenuAccessOptions = {},
): MenuTreeNode[] {
  const result: MenuTreeNode[] = []

  for (const menu of menus) {
    if (!isAccessibleMenuNode(menu, options)) continue

    const children = buildNavigationMenuTree(
      Array.isArray(menu.children) ? menu.children : [],
      options,
    )
    const normalizedMenu = { ...menu, children }

    result.push(normalizedMenu)
  }

  return result
}

/** 返回当前路由对应页面的所有可展开祖先菜单。 */
export function getActiveMenuIds(menus: MenuTreeNode[], activePath: string): string[] {
  if (!activePath) return []

  function find(nodes: MenuTreeNode[], ancestors: string[]): string[] | undefined {
    for (const menu of nodes) {
      const children = Array.isArray(menu.children) ? menu.children : []
      const menuId = menu.id ?? menu.menuId
      const nextAncestors = children.length && menuId != null
        ? [...ancestors, String(menuId)]
        : ancestors

// 自身页面命中时同样需要展开它的子页面分组（平台资源池 → 模型厂家 就是这种结构），
// 否则用户进入父页面后就找不到子页面入口。
      if (getMenuRoutePath(menu) === activePath) return nextAncestors

      const nested = find(children, nextAncestors)
      if (nested) return nested
    }
    return undefined
  }

  return find(menus, []) || []
}
