import request from '@/utils/request'

export function getRoleMenuTimes(roleId: number) {
  return request({ url: `/management/roleMenuTime/${roleId}`, method: 'get' })
}

export function getRoleMenuBaseline(roleId: number) {
  return request({ url: `/management/roleMenuTime/${roleId}/baseline`, method: 'get' })
}

export function saveRoleMenuTimes(roleId: number, data: any[]) {
  return request({ url: `/management/roleMenuTime/${roleId}`, method: 'post', data })
}

export function deleteRoleMenuTime(id: number) {
  return request({ url: `/management/roleMenuTime/${id}`, method: 'delete' })
}
