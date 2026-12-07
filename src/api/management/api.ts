import request from '@/utils/request'

export interface ApiSyncState {
  serviceName: string
  apiVersion: string
  releaseId?: string
  generation?: number
  status: string
  apiCount?: number
  syncTime?: string
  lastAttemptTime?: string
  lastAttemptReleaseId?: string
  lastError?: string
}

export interface ApiRevision {
  id: number
  revision: number
  apiVersion?: string
  changeType: string
  releaseId?: string
  generation?: number
  createTime?: string
  summary: string
  diffJson: string
}

export function getApiSyncStates() {
  return request({ url: '/management/api/sync-states', method: 'get' })
}

export function getApiRevisions(id: number, pageNum: number) {
  return request({ url: `/management/api/${id}/revisions`, method: 'get', params: { pageNum, pageSize: 10 } })
}

export function getApiDefinition(id: number, apiVersion?: string) {
  return request({ url: `/management/api/${id}/definition`, method: 'get', params: { apiVersion } })
}

export function getApiPage(params: any) {
  return request({ url: '/management/api/page', method: 'get', params })
}

export function getApiList() {
  return request({ url: '/management/api/list', method: 'get' })
}

export function getApiServices() {
  return request({ url: '/management/api/services', method: 'get' })
}

export function syncApis() {
  return request({ url: '/management/api/sync', method: 'post' })
}

export function updateApi(data: any) {
  return request({ url: '/management/api', method: 'put', data })
}

export function getApisByMenuId(menuId: number) {
  return request({ url: `/management/api/menuApi/${menuId}`, method: 'get' })
}

export function bindMenuApi(data: { menuId: number; apiIds: number[] }) {
  return request({ url: '/management/api/bindMenu', method: 'post', data })
}

export function unbindMenuApi(data: { menuId: number; apiIds: number[] }) {
  return request({ url: '/management/api/unbindMenu', method: 'delete', data })
}
