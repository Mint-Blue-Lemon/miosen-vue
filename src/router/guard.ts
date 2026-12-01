import router from './index'
import { usePermissionStore, useRuntimeConfigStore, useUserStore } from '@/stores'
import { getToken, getRefreshToken, setTokenData } from '@/utils/auth'
import { refreshToken as refreshTokenApi } from '@/api/common/auth'
import { isPublicRoute, isStaticRouteName } from './access'
import { resolveInternalRedirect } from '@/utils/redirect'

function removeDynamicRoutes() {
  router.getRoutes().forEach((route) => {
    if (route.name && !isStaticRouteName(route.name as string)) {
      router.removeRoute(route.name)
    }
  })
}

router.beforeEach(async (to) => {
  // 登录、第三方登录等公共页面不能因为残留令牌访问受保护接口。
  if (isPublicRoute(to.path)) {
    // 动态路由已装载才代表当前标签页的会话初始化完成。仅缓存菜单不能作为
    // 会话证据，否则残留 token/menu 会在 /login 与 /home 之间来回跳转。
    const sessionReady = usePermissionStore().addRoutes.length > 0
    if (to.path === '/login' && getToken() && sessionReady) {
      return { path: resolveInternalRedirect(to.query.redirect), replace: true }
    }
    return true
  }

  const token = getToken()
  if (!token) {
    return {
      path: '/login',
      query: to.path === '/' ? {} : { redirect: to.fullPath },
      replace: true,
    }
  }

  if (to.path === '/') {
    return { path: '/home', replace: true }
  }

  // token 即将过期时主动刷新，降低长时间操作中途失效的概率。
  try {
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    if (user.tokenExpireAt && user.tokenExpireAt - Date.now() < 120_000) {
      const refreshToken = getRefreshToken()
      if (refreshToken) {
        const refreshResponse: any = await refreshTokenApi(refreshToken)
        const response = refreshResponse.data
        if (response.code === 200) {
          const data = response.data
          setTokenData({
            token: data.accessToken,
            refreshToken: data.refreshToken,
            expiresIn: data.expiresIn,
          })
        }
      }
    }
  } catch {
    // 刷新失败交由后续受保护请求处理，避免阻断页面初始化。
  }

  const permissionStore = usePermissionStore()
  const runtimeConfigStore = useRuntimeConfigStore()
  const previousTenantMode = permissionStore.generatedTenantEnabled

  try {
    await runtimeConfigStore.loadRuntimeConfig()
  } catch {
    if (!runtimeConfigStore.loaded) {
      return {
        path: '/service-unavailable',
        query: { redirect: to.fullPath },
        replace: true,
      }
    }
  }

  if (previousTenantMode !== null && previousTenantMode !== runtimeConfigStore.tenantEnabled) {
    removeDynamicRoutes()
    permissionStore.resetRoutes()
  }

  if (permissionStore.addRoutes.length > 0) {
    return true
  }

  try {
    const userStore = useUserStore()
    await userStore.getInfo()

    const menus = userStore.menus || []
    if (menus.length === 0) {
      return {
        path: '/403',
        query: { redirect: to.fullPath },
        replace: true,
      }
    }

    removeDynamicRoutes()
    const accessRoutes = await permissionStore.generateRoutes(menus)
    if (accessRoutes.length === 0) {
      return {
        path: '/403',
        query: { redirect: to.fullPath },
        replace: true,
      }
    }
    accessRoutes.forEach((route) => {
      router.addRoute('Layout', route)
    })
    permissionStore.setGeneratedTenantEnabled(runtimeConfigStore.tenantEnabled)

    return {
      path: to.path,
      query: to.query,
      hash: to.hash,
      replace: true,
    }
  } catch {
    useUserStore().clearSessionState()
    return {
      path: '/login',
      query: { redirect: to.fullPath },
      replace: true,
    }
  }
})
