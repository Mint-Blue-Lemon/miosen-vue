import request from '@/utils/request'

export function getDeptTree() {
  return request({ url: '/management/dept/tree', method: 'get' })
}

export function getDeptList() {
  return request({ url: '/management/dept', method: 'get' })
}

export function getDeptById(id: number) {
  return request({ url: `/management/dept/${id}`, method: 'get' })
}

export function saveDept(data: any) {
  return request({ url: '/management/dept', method: 'post', data, meta: { silent: true } })
}

export function deleteDept(id: number) {
  return request({ url: `/management/dept/${id}`, method: 'delete', meta: { silent: true } })
}
