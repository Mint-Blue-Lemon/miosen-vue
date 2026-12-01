import request from '@/utils/request'

export type TenantStatus = 0 | 1

export interface TenantRecord {
  id: number
  tenantCode: string
  name: string
  contactName?: string
  contactPhone?: string
  domain?: string
  logoUrl?: string
  expireTime?: string | null
  status: TenantStatus
  remark?: string
  version?: number
  createTime?: string
  updateTime?: string
}

export interface TenantQueryParams {
  pageNum: number
  pageSize: number
  tenantCode?: string
  name?: string
  status?: TenantStatus
}

export interface TenantPageResult {
  list: TenantRecord[]
  total: number
}

export interface TenantFormValue {
  id?: number
  tenantCode: string
  name: string
  contactName: string
  contactPhone: string
  domain: string
  expireTime: string
  status: TenantStatus
  remark: string
  version?: number
}

export interface TenantSavePayload {
  id?: number
  tenantCode: string
  name: string
  contactName?: string
  contactPhone?: string
  domain?: string
  expireTime: string | null
  status: TenantStatus
  remark?: string
  version?: number
}

export interface TenantStatusPayload {
  id: number
  status: TenantStatus
  version?: number
}

export const TenantPermission = {
  LIST: 'system:tenant:list',
  ADD: 'system:tenant:add',
  EDIT: 'system:tenant:edit',
  STATUS: 'system:tenant:status',
} as const

export function createEmptyTenantForm(): TenantFormValue {
  return {
    id: undefined,
    tenantCode: '',
    name: '',
    contactName: '',
    contactPhone: '',
    domain: '',
    expireTime: '',
    status: 0,
    remark: '',
    version: undefined,
  }
}

function optionalText(value: string): string | undefined {
  const normalized = value.trim()
  return normalized || undefined
}

export function toTenantSavePayload(form: TenantFormValue): TenantSavePayload {
  return {
    id: form.id,
    tenantCode: form.tenantCode.trim(),
    name: form.name.trim(),
    contactName: optionalText(form.contactName),
    contactPhone: optionalText(form.contactPhone),
    domain: optionalText(form.domain),
    expireTime: form.expireTime || null,
    status: form.status,
    remark: optionalText(form.remark),
    version: form.version,
  }
}

export function getTenantPage(params: TenantQueryParams): Promise<ApiResponse<TenantPageResult>> {
  return request({ url: '/management/tenant/page', method: 'get', params })
}

export function addTenant(data: TenantSavePayload): Promise<ApiResponse<TenantRecord>> {
  return request({ url: '/management/tenant', method: 'post', data })
}

export function updateTenant(data: TenantSavePayload): Promise<ApiResponse<boolean>> {
  return request({ url: '/management/tenant', method: 'put', data })
}

export function updateTenantStatus(data: TenantStatusPayload): Promise<ApiResponse<boolean>> {
  return request({ url: '/management/tenant/status', method: 'put', data, meta: { silent: true } })
}
