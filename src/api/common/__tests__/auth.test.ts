import { afterEach, describe, expect, it, vi } from 'vitest'

const requestMock = vi.hoisted(() => vi.fn())

vi.mock('@/utils/request', () => ({ default: requestMock }))

import { getCode, getLoginConfig, login } from '@/api/common/auth'

describe('authentication api', () => {
  afterEach(() => requestMock.mockReset())

  it('does not attach a stale session to anonymous login flows', () => {
    getLoginConfig()
    login({ username: 'demo', password: 'password' })
    getCode({ codeType: 1 })

    expect(requestMock).toHaveBeenNthCalledWith(1, {
      url: '/management/user/login',
      method: 'get',
      meta: { noAuth: true, silent: true },
    })
    expect(requestMock).toHaveBeenNthCalledWith(2, {
      url: '/management/user/login',
      method: 'post',
      data: { username: 'demo', password: 'password' },
      meta: { noAuth: true, silent: true },
    })
    expect(requestMock).toHaveBeenNthCalledWith(3, {
      url: '/management/user/getCode',
      method: 'post',
      data: { codeType: 1 },
      meta: { noAuth: true },
    })
  })
})
