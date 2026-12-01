import { defineStore } from 'pinia'
import { ref } from 'vue'
import { login, getLoginUser, getUserMenus as getUserMenusApi, logout as logoutApi, type LoginParams } from '@/api/common/auth'
import {
  getToken,
  getRefreshToken,
  setToken,
  setTokenData,
  removeToken,
  getUser,
  setUser,
  getRoles,
  setRoles,
  getMenus,
  setMenus,
  clearAuth,
} from '@/utils/auth'
import router from '@/router'
import { isStaticRouteName } from '@/router/access'
import { usePermissionStore } from './permission'

export const useUserStore = defineStore('user', () => {
  // 菜单接口超时阈值：超过后回退到内嵌/缓存菜单，避免登录流程无限等待。
  const MENU_LOAD_TIMEOUT = 8000

  const token = ref<string>(getToken() || '')
  const userInfo = ref<AnyObj>(getUser() || {})
  const roles = ref<string[]>(getRoles() || [])
  const menus = ref<any[]>(getMenus() || [])

  /**
   * 登录操作。
   * 这里只保存令牌，菜单和角色由 getInfo() 加载。
   */
  async function loginAction(loginForm: LoginParams): Promise<{ needVerify: boolean; data: any }> {
    const res: ApiResponse = await login(loginForm)

    // 1002：新设备需要完成验证。
    if (res.code === 1002) {
      return { needVerify: true, data: res.data }
    }

    const data = res.data
    token.value = data.token
    userInfo.value = data
    // 先保存用户数据，再合并令牌（setTokenData 会读取已有的 user 并合并）
    setUser(data)
    setTokenData({
      token: data.token,
      refreshToken: data.refreshToken || '',
      expiresIn: data.expiresIn,
    })

    return { needVerify: false, data }
  }

  /**
   * 获取当前用户信息（角色、部门等）和菜单。
   * 登录成功和页面刷新后调用。
   */
  async function getInfo() {
    // 用户信息是登录链路的强依赖；菜单接口即使变慢或失败，也不能把用户卡在登录页。
    const userRes = await getLoginUser()
    const userData = userRes.data

    userInfo.value = userData
    // 合并到 localStorage，保留 token/refreshToken 等登录时存入的字段
    const existing = getUser() || {}
    setUser({ ...existing, ...userData })

    // 保存角色。
    const roleList: string[] = userData.roleFlags || (userData.role ? [userData.role] : [])
    roles.value = roleList
    setRoles(roleList)

    // 菜单优先取接口结果；超时/异常时退回用户信息内嵌菜单或本地缓存，保证能进入系统。
    const menuList = await loadMenusWithFallback(userData.menus)
    menus.value = menuList
    setMenus(menuList)

    return userData
  }

  /**
   * 加载菜单树，带超时与多级兜底：
   * 1. 正常调用 getUserMenus，最多等待 MENU_LOAD_TIMEOUT 毫秒；
   * 2. 失败时使用 getLoginUser 返回的内嵌菜单；
   * 3. 再退回本地缓存菜单。
   * 空结果表示确实没有可访问菜单，由调用方判定为无权限。
   */
  async function loadMenusWithFallback(inlineMenus?: any[]): Promise<any[]> {
    const cached = getMenus() || []
    try {
      const menuRes = await withTimeout(getUserMenusApi(), MENU_LOAD_TIMEOUT, '菜单加载超时')
      const list: any[] = menuRes?.data?.menus || []
      if (list.length > 0) return list
    } catch (error) {
      console.warn('[user] 菜单接口加载失败，尝试兜底菜单', error)
    }
    if (Array.isArray(inlineMenus) && inlineMenus.length > 0) return inlineMenus
    return cached
  }

  function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(message)), ms)
      promise.then(
        (value) => {
          clearTimeout(timer)
          resolve(value)
        },
        (error) => {
          clearTimeout(timer)
          reject(error)
        },
      )
    })
  }

  function clearSessionState() {
    token.value = ''
    userInfo.value = {}
    roles.value = []
    menus.value = []
    clearAuth()
    removeToken()

    const permissionStore = usePermissionStore()
    permissionStore.resetRoutes()

    router.getRoutes().forEach(route => {
      if (route.name && !isStaticRouteName(route.name as string)) {
        router.removeRoute(route.name)
      }
    })
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('auth:expired', clearSessionState)
  }

  /**
   * 注销操作。
   */
  async function logout() {
    // 通知后端吊销 Access Token 和 Refresh Token
    try {
      const currentToken = getToken()
      const currentRefreshToken = getRefreshToken()
      if (currentToken) {
        await logoutApi(currentToken, currentRefreshToken || undefined)
      }
    } catch {
      // 即使后端吊销失败，也要清除本地状态
    }

    clearSessionState()

    window.location.href = '/login'
  }

  function resetToken() {
    token.value = ''
    removeToken()
  }

  return {
    token,
    userInfo,
    roles,
    menus,
    loginAction,
    getInfo,
    logout,
    clearSessionState,
    resetToken,
  }
})
