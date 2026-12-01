import request from '@/utils/request'

export function getOperLogPage(params: any) {
  return request({ url: '/management/operLog', method: 'get', params })
}

export function getOperLogById(id: number) {
  return request({ url: `/management/operLog/${id}`, method: 'get' })
}

export function cleanOperLog() {
  return request({ url: '/management/operLog/clean', method: 'delete' })
}

export function deleteOperLog(id: number) {
  return request({ url: `/management/operLog/${id}`, method: 'delete' })
}

export function addLoginLog(data: any) {
  return request({ url: '/management/loginLog/add', method: 'post', data })
}

export function getLoginLogPage(params: any) {
  return request({ url: '/management/loginLog', method: 'get', params })
}

export function deleteLoginLog(id: number) {
  return request({ url: `/management/loginLog/${id}`, method: 'delete' })
}

export function cleanLoginLog() {
  return request({ url: '/management/loginLog/clean', method: 'delete' })
}
