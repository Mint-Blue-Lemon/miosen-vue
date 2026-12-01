import {
  buildNavigationMenuTree,
  getMenuRoutePath,
  getMenuType,
  type MenuTreeNode,
} from './menuTree'

export interface NavigationCommand {
  path: string
  label: string
  breadcrumb: string
}

export function buildNavigationCommands(menus: MenuTreeNode[]): NavigationCommand[] {
  const commands = new Map<string, NavigationCommand>([
    ['/home', { path: '/home', label: '首页', breadcrumb: '首页' }],
  ])

  function collect(nodes: MenuTreeNode[], ancestors: string[] = []) {
    for (const menu of nodes) {
      const label = typeof menu.name === 'string' ? menu.name.trim() : ''
      const breadcrumb = label ? [...ancestors, label] : ancestors
      const path = getMenuRoutePath(menu)

      if (getMenuType(menu) === 'C' && path && label && !commands.has(path)) {
        commands.set(path, { path, label, breadcrumb: breadcrumb.join(' / ') })
      }

      collect(Array.isArray(menu.children) ? menu.children : [], breadcrumb)
    }
  }

  collect(buildNavigationMenuTree(menus, { includeHidden: false }))
  return [...commands.values()]
}

export function filterNavigationCommands(
  commands: NavigationCommand[],
  query: string,
  limit = 12,
): NavigationCommand[] {
  const normalizedQuery = query.trim().toLocaleLowerCase()
  if (!normalizedQuery) return commands.slice(0, limit)

  return commands
    .filter(command => `${command.label} ${command.breadcrumb} ${command.path}`
      .toLocaleLowerCase()
      .includes(normalizedQuery))
    .slice(0, limit)
}
