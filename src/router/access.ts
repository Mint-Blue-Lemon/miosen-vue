export const publicRoutePaths = [
  '/login',
  '/404',
  '/403',
  '/service-unavailable',
  '/social/callback',
  '/social/bind-account',
] as const

export const staticRouteNames = [
  'Login',
  '404',
  '403',
  'ServiceUnavailable',
  'NotFound',
  'Layout',
  'Home',
  '个人信息',
  '修改密码',
  'SocialCallback',
  'SocialBindAccount',
] as const

const publicRoutePathSet = new Set<string>(publicRoutePaths)
const staticRouteNameSet = new Set<string>(staticRouteNames)

export function isPublicRoute(path: string) {
  return publicRoutePathSet.has(path)
}

export function isStaticRouteName(name: string) {
  return staticRouteNameSet.has(name)
}
