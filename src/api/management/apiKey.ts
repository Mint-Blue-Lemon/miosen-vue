import request from '@/utils/request'

export interface ApiKeyRecord {
  id: number
  keyName: string
  keySecret?: string
  roleId?: number | null
  roleFlag?: string | null
  status?: number
  expireTime?: string | null
  description?: string | null
  version?: number
  createBy?: number | null
  createTime?: string | null
  updateTime?: string | null
}

export interface ApiKeyQuery {
  pageNum: number
  pageSize: number
  keyName?: string
  status?: number | undefined
}

export interface ApiKeyPayload {
  keyName: string
  roleId?: number | null
  roleFlag: string
  expireTime?: string | null
  description?: string | null
}

export function getApiKeyPage(params: ApiKeyQuery) {
  return request({ url: '/common/auth/api-key/list', method: 'get', params })
}

export function getApiKeyDetail(id: number) {
  return request({ url: `/common/auth/api-key/${id}`, method: 'get' })
}

export function createApiKey(data: ApiKeyPayload) {
  return request({ url: '/common/auth/api-key/create', method: 'post', data })
}

export function updateApiKey(data: ApiKeyPayload & { id: number; version?: number; status?: number }) {
  return request({ url: '/common/auth/api-key/update', method: 'put', data })
}

export function deleteApiKey(id: number) {
  return request({ url: `/common/auth/api-key/${id}`, method: 'delete' })
}

export function enableApiKey(id: number) {
  return request({ url: `/common/auth/api-key/${id}/enable`, method: 'put' })
}

export function disableApiKey(id: number) {
  return request({ url: `/common/auth/api-key/${id}/disable`, method: 'put' })
}