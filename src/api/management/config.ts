import request from '@/utils/request'

export function getConfigList() {
  return request({ url: '/management/config', method: 'get' })
}

export function getConfigPage(params: any) {
  return request({ url: '/management/config/page', method: 'get', params })
}

export function getConfigByKey(key: string) {
  return request({ url: `/management/config/key/${key}`, method: 'get' })
}

export function saveConfig(data: any) {
  return request({ url: '/management/config', method: 'post', data, meta: { silent: true } })
}

export function deleteConfig(id: number) {
  return request({ url: `/management/config/${id}`, method: 'delete' })
}

export function refreshConfigCache() {
  return request({ url: '/management/config/cache/refresh', method: 'post' })
}
