import request from '@/utils/request'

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
