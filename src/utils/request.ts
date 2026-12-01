import axios from 'axios'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'
import { clearAuth, getRefreshToken, getToken, setTokenData } from './auth'
import { refreshToken as refreshTokenApi } from '@/api/common/auth'
import { getErrorMessage, handleErrorCode } from './errorCode'
import { useUiStore } from '@/stores'

const service = axios.create({
  baseURL: import.meta.env.VITE_APP_BASE_API || '/',
  timeout: 30000,
})

// 刷新令牌状态管理
let isRefreshing = false
let failedQueue: Array<{
  resolve: (token: string) => void
  reject: (error: unknown) => void
}> = []
let sessionExpiredHandled = false

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _authRetried?: boolean
}

function processQueue(error: unknown, token: string | null = null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error)
    } else {
      prom.resolve(token!)
    }
  })
  failedQueue = []
}

function isRefreshRequest(config?: RetryableRequestConfig | null): boolean {
  return Boolean(config?.url?.includes('/auth/refresh'))
}

function setAuthorization(config: RetryableRequestConfig, token: string) {
  config.headers = config.headers || {}
  config.headers.Authorization = `Bearer ${token}`
  config.headers.token = token
}

function responseMessage(value: unknown, fallback: string): string {
  if (value && typeof value === 'object' && 'msg' in value && typeof value.msg === 'string' && value.msg) {
    return value.msg
  }
  if (value instanceof Error && value.message) return value.message
  return fallback
}

async function getFreshToken(refreshToken: string): Promise<string> {
  const refreshResponse: any = await refreshTokenApi(refreshToken)
  const payload = refreshResponse?.data
  if (!payload || payload.code !== 200 || !payload.data?.accessToken) {
    throw new Error(responseMessage(payload, '刷新令牌失败'))
  }

  const data = payload.data
  setTokenData({
    token: data.accessToken,
    refreshToken: data.refreshToken || refreshToken,
    expiresIn: data.expiresIn,
  })
  sessionExpiredHandled = false
  return data.accessToken
}

function handleSessionExpired(message = '登录已过期，请重新登录') {
  clearAuth()
  useUiStore().resetLoading()
  processQueue(new Error(message))
  isRefreshing = false

  if (sessionExpiredHandled) return
  sessionExpiredHandled = true
  ElMessage.warning(message)
  window.dispatchEvent(new CustomEvent('auth:expired'))

  if (window.location.pathname === '/login') return
  const redirect = `${window.location.pathname}${window.location.search}${window.location.hash}`
  window.location.replace(`/login?redirect=${encodeURIComponent(redirect)}`)
}

function retryUnauthorized(config: RetryableRequestConfig, error: unknown): Promise<any> {
  if ((config as any).meta?.noAuth) return Promise.reject(error)

  if (config._authRetried || isRefreshRequest(config)) {
    handleSessionExpired(responseMessage(error, '登录已过期，请重新登录'))
    return Promise.reject(error)
  }

  const refreshToken = getRefreshToken()
  if (!refreshToken) {
    handleSessionExpired(responseMessage(error, '未登录或登录已过期'))
    return Promise.reject(error)
  }

  config._authRetried = true
  if (isRefreshing) {
    return new Promise((resolve, reject) => {
      failedQueue.push({
        resolve: (token: string) => {
          setAuthorization(config, token)
          resolve(service(config))
        },
        reject,
      })
    })
  }

  isRefreshing = true
  return getFreshToken(refreshToken)
    .then((token) => {
      processQueue(null, token)
      setAuthorization(config, token)
      return service(config)
    })
    .catch((refreshError) => {
      processQueue(refreshError)
      handleSessionExpired(responseMessage(refreshError, '登录已过期，请重新登录'))
      return Promise.reject(refreshError)
    })
    .finally(() => {
      isRefreshing = false
    })
}

type MenuRetryableConfig = RetryableRequestConfig & { _menuRetried?: boolean }

let menuSnapshotRefresh: Promise<void> | null = null

/**
 * 菜单权限（角色菜单、用户额外授权）变更后，后端会推进菜单版本，
 * 旧登录态的快照随即失效。这里先刷新菜单快照，再重试本次请求，
 * 让管理员改完权限可以继续操作，而不是被“菜单权限已更新”卡住。
 */
function refreshMenuSnapshot(): Promise<void> {
  if (!menuSnapshotRefresh) {
    menuSnapshotRefresh = service
      .get('/management/user/getUserMenus', { meta: { silent: true } } as any)
      .then(() => undefined)
      .catch(() => undefined)
      .finally(() => {
        menuSnapshotRefresh = null
      })
  }
  return menuSnapshotRefresh
}

function isMenuSnapshotStale(message?: string | null): boolean {
  return typeof message === 'string' && message.includes('菜单权限已更新')
}

function retryMenuStale(config: MenuRetryableConfig, message?: string | null): Promise<any> | null {
  if (!config || !isMenuSnapshotStale(message) || config._menuRetried || isRefreshRequest(config)) {
    return null
  }
  config._menuRetried = true
  return refreshMenuSnapshot().then(() => service(config))
}

// 请求拦截器
service.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // 公开接口不带 token
    const noAuth = (config as any).meta?.noAuth
    if (!noAuth) {
      const token = getToken()
      if (token) {
        sessionExpiredHandled = false
        config.headers['Authorization'] = `Bearer ${token}`
        config.headers['token'] = token
      }
    }

    const uiStore = useUiStore()
    if (!(config as any).meta?.silent) {
      uiStore.startRequest()
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
service.interceptors.response.use(
  (response: AxiosResponse): any => {
    const uiStore = useUiStore()
    if (!(response.config as any).meta?.silent) {
      uiStore.finishRequest()
    }
    // responseType 为 blob 时返回原始响应
    if (response.config.responseType === 'blob') {
      return response
    }

    const res = response.data
    if (!res || typeof res !== 'object' || Array.isArray(res)
      || !('code' in res) || !["number", "string"].includes(typeof res.code)
      || !Number.isFinite(Number(res.code))) {
      return Promise.reject(new Error('服务返回了无效响应'))
    }
    const responseCode = Number(res.code)

    // 业务响应中的 401 与 Gateway 的 HTTP 401 走同一套刷新流程。
    if (responseCode === 401) {
      return retryUnauthorized(response.config as RetryableRequestConfig, new Error(res.msg || '未登录或登录已过期'))
    }

    // 1002（新设备验证）交给调用方处理
    if (responseCode === 1002) {
      return res
    }

    // 处理非 200 响应
    if (responseCode !== 200) {
      const menuRetry = retryMenuStale(response.config as MenuRetryableConfig, res.msg)
      if (menuRetry) return menuRetry
      // silent 请求由调用方自行降级，不向用户弹出全局错误。
      if (!(response.config as any).meta?.silent) {
        handleErrorCode(responseCode, res.msg)
      }
      return Promise.reject(new Error(res.msg || '请求失败'))
    }

    return res
  },
  (error) => {
    const uiStore = useUiStore()
    const silent = Boolean((error.config as any)?.meta?.silent)
    if (!silent) {
      uiStore.finishRequest()
    }
    if (error.code === 'ERR_CANCELED' || error.name === 'CanceledError') {
      return Promise.reject(error)
    }
    // HTTP 401（Gateway 返回的状态码）也尝试刷新令牌
    if (error.response?.status === 401 && error.config) {
      return retryUnauthorized(error.config as RetryableRequestConfig, error)
    }

    // 网关/容器层返回的非 2xx（403/404/502 等）也要给出可读提示，不能把裸 AxiosError 抛给页面
    const body = error.response?.data
    const httpStatus = Number(error.response?.status)
    if (body && typeof body === 'object' && typeof body.msg === 'string' && body.msg) {
      const menuRetry = error.config
        ? retryMenuStale(error.config as MenuRetryableConfig, body.msg)
        : null
      if (menuRetry) return menuRetry
      const code = Number(body.code) || httpStatus
      if (!silent) handleErrorCode(code, body.msg)
      return Promise.reject(new Error(body.msg))
    }
    if (Number.isFinite(httpStatus) && httpStatus > 0) {
      if (!silent) handleErrorCode(httpStatus, error.message)
      return Promise.reject(new Error(getErrorMessage(httpStatus, error.message)))
    }

    const message = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
      ? '请求超时，请稍后重试'
      : navigator.onLine === false
        ? '当前网络不可用，请检查网络连接后重试'
        : '暂时无法连接服务器，请稍后重试'
    if (!silent) handleErrorCode(503, message)
    return Promise.reject(new Error(message))
  }
)

/**
 * 类型化请求封装：返回去除 AxiosResponse 外壳后的响应数据。
 * 响应拦截器会拆除 Axios 响应包装，调用方直接获得 { code, msg, data }。
 */
function request(config: any): Promise<any> {
  return service(config)
}

export default request
