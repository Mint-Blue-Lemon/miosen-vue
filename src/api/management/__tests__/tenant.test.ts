import { describe, expect, it } from 'vitest'
import { createEmptyTenantForm, toTenantSavePayload } from '../tenant'

describe('tenant payload', () => {
  it('normalizes structured tenant form fields for the backend contract', () => {
    const form = createEmptyTenantForm()
    Object.assign(form, {
      id: 8,
      tenantCode: ' ACME_CORP ',
      name: ' Acme 企业 ',
      contactName: ' ',
      contactPhone: ' +1-202-555-0120 ',
      domain: ' acme.example.com ',
      expireTime: '',
      status: 0,
      remark: ' 企业客户 ',
      version: 3,
    })

    expect(toTenantSavePayload(form)).toEqual({
      id: 8,
      tenantCode: 'ACME_CORP',
      name: 'Acme 企业',
      contactName: undefined,
      contactPhone: '+1-202-555-0120',
      domain: 'acme.example.com',
      expireTime: null,
      status: 0,
      remark: '企业客户',
      version: 3,
    })
  })
})
