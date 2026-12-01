import request from '@/utils/request'

export function getRolePage(params: any) {
  return request({ url: '/management/role/page', method: 'get', params })
}

export function getRoleList() {
  return request({ url: '/management/role', method: 'get' })
}

export function saveRole(data: any) {
  return request({ url: '/management/role', method: 'post', data, meta: { silent: true } })
}

export function deleteRole(id: number) {
  return request({ url: `/management/role/${id}`, method: 'delete' })
}

export function deleteRoleBatch(ids: number[]) {
  return request({ url: '/management/role/del/batch', method: 'post', data: ids })
}

export function getRoleMenu(roleId: number) {
  return request({ url: `/management/role/roleMenu/${roleId}`, method: 'get' })
}

export function setRoleMenu(roleId: number, menuIds: number[], linkage: boolean) {
  return request({ url: `/management/role/roleMenu/${roleId}`, method: 'post', data: menuIds, params: { linkage }, meta: { silent: true } })
}
