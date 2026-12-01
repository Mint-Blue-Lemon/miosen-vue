import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const service = vi.fn((config: any) => Promise.resolve({ retried: true, config }))
  const responseUse = vi.fn()
  const requestUse = vi.fn()
  return {
    service,
    responseUse,
    requestUse,
    refreshTokenApi: vi.fn(),
    getToken: vi.fn(() => 'old-access-token'),
    getRefreshToken: vi.fn(() => 'refresh-token'),
    setTokenData: vi.fn(),
    clearAuth: vi.fn(),
    startRequest: vi.fn(),
    finishRequest: vi.fn(),
    resetLoading: vi.fn(),
    warning: vi.fn(),
    handleErrorCode: vi.fn(),
  }
})

vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => Object.assign(mocks.service, {
      interceptors: {
        request: { use: mocks.requestUse },
        response: { use: mocks.responseUse },
      },
    })),
  },
}))

vi.mock('@/utils/auth', () => ({
  clearAuth: mocks.clearAuth,
  getRefreshToken: mocks.getRefreshToken,
  getToken: mocks.getToken,
  setTokenData: mocks.setTokenData,
}))

vi.mock('@/api/common/auth', () => ({ refreshToken: mocks.refreshTokenApi }))
vi.mock('@/utils/errorCode', () => ({ handleErrorCode: mocks.handleErrorCode }))
vi.mock('element-plus', () => ({ ElMessage: { warning: mocks.warning } }))
vi.mock('@/stores', () => ({
  useUiStore: () => ({
    startRequest: mocks.startRequest,
    finishRequest: mocks.finishRequest,
    resetLoading: mocks.resetLoading,
  }),
}))

import '@/utils/request'

const responseSuccessHandler = mocks.responseUse.mock.calls[0][0] as (response: any) => Promise<any> | any
const responseErrorHandler = mocks.responseUse.mock.calls[0][1] as (error: any) => Promise<any>

function responseHandler() {
  return responseSuccessHandler
}

describe('request response handling', () => {
  beforeEach(() => {
    mocks.service.mockClear()
    mocks.refreshTokenApi.mockReset()
    mocks.setTokenData.mockClear()
    mocks.handleErrorCode.mockClear()
    mocks.getToken.mockReturnValue('old-access-token')
    mocks.getRefreshToken.mockReturnValue('refresh-token')
    mocks.service.mockImplementation((config: any) => Promise.resolve({ retried: true, config }))
  })

  it('gives timeouts a readable error without automatically replaying writes', async () => {
    await expect(responseErrorHandler({ code: 'ECONNABORTED', config: { method: 'post', meta: { silent: true } } })).rejects.toThrow('请求超时')
    expect(mocks.service).not.toHaveBeenCalled()
    expect(mocks.handleErrorCode).not.toHaveBeenCalled()
  })

  it('does not display an error for an intentionally cancelled request', async () => {
    const cancelled = { code: 'ERR_CANCELED', config: { meta: {} } }
    await expect(responseErrorHandler(cancelled)).rejects.toBe(cancelled)
    expect(mocks.handleErrorCode).not.toHaveBeenCalled()
  })

  it('rejects a non-standard gateway response with a stable error', async () => {
    const handler = responseHandler()

    await expect(handler({
      config: { meta: { silent: true } },
      data: '<html>502 Bad Gateway</html>',
    })).rejects.toThrow('服务返回了无效响应')
    expect(mocks.handleErrorCode).not.toHaveBeenCalled()
  })

  it('refreshes only once when concurrent requests receive business 401', async () => {
    let resolveRefresh!: (value: any) => void
    mocks.refreshTokenApi.mockReturnValue(new Promise(resolve => {
      resolveRefresh = resolve
    }))
    const handler = responseHandler()
    const first = handler({
      config: { url: '/management/user/info', headers: {}, meta: {} },
      data: { code: 401, msg: '登录已过期' },
    })
    const second = handler({
      config: { url: '/management/menu/userMenus', headers: {}, meta: {} },
      data: { code: 401, msg: '登录已过期' },
    })

    expect(mocks.refreshTokenApi).toHaveBeenCalledTimes(1)
    resolveRefresh({
      data: {
        code: 200,
        data: { accessToken: 'new-access-token', refreshToken: 'new-refresh-token', expiresIn: 3600 },
      },
    })

    const results = await Promise.all([first, second])
    expect(results).toHaveLength(2)
    expect(mocks.service).toHaveBeenCalledTimes(2)
    expect(mocks.service.mock.calls.map(call => call[0].headers.Authorization))
      .toEqual(['Bearer new-access-token', 'Bearer new-access-token'])
    expect(mocks.setTokenData).toHaveBeenCalledWith({
      token: 'new-access-token',
      refreshToken: 'new-refresh-token',
      expiresIn: 3600,
    })
  })

  it('does not refresh an explicitly anonymous request after 401', async () => {
    const handler = responseHandler()
    await expect(handler({
      config: { url: '/management/user/login', headers: {}, meta: { noAuth: true } },
      data: { code: 401, msg: '登录失败' },
    })).rejects.toThrow('登录失败')
    expect(mocks.refreshTokenApi).not.toHaveBeenCalled()
  })
})
