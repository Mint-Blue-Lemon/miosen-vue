import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getLoginConfig, type LoginConfig } from '@/api/common/auth'
import { useRuntimeConfigStore } from '../runtimeConfig'

vi.mock('@/api/common/auth', () => ({
  getLoginConfig: vi.fn(),
}))

const mockedGetLoginConfig = vi.mocked(getLoginConfig)

function config(overrides: Partial<LoginConfig> = {}): LoginConfig {
  return {
    tenantEnabled: false,
    registrationEnabled: false,
    passwordRegistrationEnabled: false,
    passwordCaptchaEnabled: false,
    socialRegistrationEnabled: false,
    tenantSelfServiceEnabled: false,
    invitationEnabled: false,
    contactVerificationRequired: false,
    tenantApprovalRequired: false,
    ...overrides,
  }
}

describe('runtime authentication configuration', () => {
  beforeEach(() => {
    sessionStorage.clear()
    mockedGetLoginConfig.mockReset()
    setActivePinia(createPinia())
  })

  it('confirms cached tenant mode and registration policy with the backend', async () => {
    sessionStorage.setItem('miosen-runtime-config', JSON.stringify(config({ tenantEnabled: false })))
    mockedGetLoginConfig.mockResolvedValue({
      code: 200,
      msg: 'success',
      data: config({
        tenantEnabled: true,
        registrationEnabled: true,
        passwordCaptchaEnabled: true,
        socialRegistrationEnabled: true,
        tenantSelfServiceEnabled: true,
        invitationEnabled: true,
      }),
    } as any)

    const store = useRuntimeConfigStore()
    expect(store.loaded).toBe(true)
    expect(store.initialized).toBe(false)
    expect(store.tenantEnabled).toBe(false)

    await store.loadRuntimeConfig()

    expect(mockedGetLoginConfig).toHaveBeenCalledTimes(1)
    expect(store.initialized).toBe(true)
    expect(store.tenantEnabled).toBe(true)
    expect(store.registrationEnabled).toBe(true)
    expect(store.config.passwordCaptchaEnabled).toBe(true)
    expect(store.socialRegistrationEnabled).toBe(true)
    expect(store.tenantSelfServiceEnabled).toBe(true)
    expect(store.invitationEnabled).toBe(true)
  })

  it('deduplicates concurrent configuration requests', async () => {
    let resolveRequest: ((value: any) => void) | undefined
    mockedGetLoginConfig.mockReturnValue(new Promise(resolve => {
      resolveRequest = resolve
    }) as any)

    const store = useRuntimeConfigStore()
    const first = store.loadRuntimeConfig()
    const second = store.loadRuntimeConfig()
    const expected = config({ tenantEnabled: true, invitationEnabled: true })

    expect(mockedGetLoginConfig).toHaveBeenCalledTimes(1)
    resolveRequest?.({ code: 200, msg: 'success', data: expected })

    await expect(first).resolves.toEqual(expected)
    await expect(second).resolves.toEqual(expected)
  })

  it('updates all capabilities when a forced refresh reports a mode change', async () => {
    mockedGetLoginConfig
      .mockResolvedValueOnce({
        code: 200,
        msg: 'success',
        data: config({ tenantEnabled: true, tenantSelfServiceEnabled: true }),
      } as any)
      .mockResolvedValueOnce({
        code: 200,
        msg: 'success',
        data: config({ registrationEnabled: true, socialRegistrationEnabled: true }),
      } as any)

    const store = useRuntimeConfigStore()
    await store.loadRuntimeConfig()
    expect(store.tenantEnabled).toBe(true)
    expect(store.tenantSelfServiceEnabled).toBe(true)

    const refreshed = await store.loadRuntimeConfig(true)
    expect(store.tenantEnabled).toBe(false)
    expect(store.registrationEnabled).toBe(true)
    expect(store.socialRegistrationEnabled).toBe(true)
    expect(sessionStorage.getItem('miosen-runtime-config')).toBe(JSON.stringify(refreshed))
  })
})
