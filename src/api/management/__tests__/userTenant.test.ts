import { describe, expect, it, vi } from 'vitest'
import request from '@/utils/request'
import { exportUser, hasRequiredTenant, normalizeUserPage } from '../user'

vi.mock('@/utils/request', () => ({ default: vi.fn() }))

describe('user tenant assignment rules', () => {
  it('requires a positive tenant id before saving a user', () => {
    expect(hasRequiredTenant(undefined)).toBe(false)
    expect(hasRequiredTenant(0)).toBe(false)
    expect(hasRequiredTenant(12)).toBe(true)
  })

  it('reads the MyBatis-Plus page returned by the standard API response', () => {
    const records = [{ id: 1, username: 'admin' }]

    expect(normalizeUserPage({
      code: 200,
      data: { records, total: 1 },
    })).toEqual({ records, total: 1 })
  })

  it('accepts a nested gateway page envelope without silently rendering an empty table', () => {
    const records = [{ id: 2, username: 'tenant-user' }]

    expect(normalizeUserPage({
      data: { page: { rows: records, totalCount: '12' } },
    })).toEqual({ records, total: 12 })
    expect(normalizeUserPage(records)).toEqual({ records, total: 1 })
    expect(normalizeUserPage({ data: { unexpected: true } })).toBeUndefined()
  })

  it('submits the selected export filters without a page limit', async () => {
    vi.mocked(request).mockResolvedValue({ code: 200, data: { id: 42 } })

    await exportUser({ tenantId: 23, deptId: 11, username: 'member', nickname: '', phone: '' })

    expect(request).toHaveBeenCalledWith({
      url: '/management/user/export',
      method: 'post',
      data: { tenantId: 23, deptId: 11, username: 'member', nickname: '', phone: '' },
      meta: { silent: true },
    })
  })
})
