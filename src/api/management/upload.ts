import request from '@/utils/request'

export interface UploadConfigView {
  id: number
  name: string
  storageType: string
  isDefault: number
  status: number
  domain?: string
  bucket?: string
  endpoint?: string
  basePath?: string
  localPath?: string
  maxSize?: number
  allowedTypes?: string
  remark?: string
  version?: number
  accessKeyConfigured?: boolean
  secretKeyConfigured?: boolean
}

export interface UploadConfigSavePayload {
  id?: number
  name: string
  storageType: string
  isDefault: number
  status: number
  domain?: string
  bucket?: string
  endpoint?: string
  accessKey?: string
  secretKey?: string
  basePath?: string
  localPath?: string
  maxSize?: number
  allowedTypes?: string
  remark?: string
  version?: number
}

export function getUploadConfigList() {
  return request({ url: '/management/upload/config', method: 'get' })
}

export function getUploadConfigPage(params: any) {
  return request({ url: '/management/upload/config/page', method: 'get', params })
}

export function getDefaultUploadConfig() {
  return request({ url: '/management/upload/config/default', method: 'get' })
}

export function saveUploadConfig(data: UploadConfigSavePayload) {
  return request({ url: '/management/upload/config', method: 'post', data })
}

export function setDefaultUploadConfig(id: number) {
  return request({ url: `/management/upload/config/${id}/default`, method: 'post' })
}

export function deleteUploadConfig(id: number) {
  return request({ url: `/management/upload/config/${id}`, method: 'delete' })
}
