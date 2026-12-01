import request from '@/utils/request'

export function getMenuTree() {
  return request({ url: '/management/menu', method: 'get' })
}

export function getMenuPage(params: any) {
  return request({ url: '/management/menu/page', method: 'get', params })
}

export function getMenuById(id: number) {
  return request({ url: `/management/menu/${id}`, method: 'get' })
}

export function saveMenu(data: any) {
  return request({ url: '/management/menu', method: 'post', data })
}

export function deleteMenu(id: number) {
  return request({ url: `/management/menu/${id}`, method: 'delete' })
}

export function deleteMenuBatch(ids: number[]) {
  return request({ url: '/management/menu/del/batch', method: 'post', data: ids })
}

export function getAllMenuIds() {
  return request({ url: '/management/menu/ids', method: 'get' })
}

export function getMenuIcons() {
  return request({ url: '/management/menu/icons', method: 'get' })
}

/** 查询当前操作员可为目标主体分配的菜单树。 */
export function getAssignableMenuTree(targetTenantId?: number) {
  const params: Record<string, number> = {}
  if (targetTenantId != null && targetTenantId > 0) params.targetTenantId = targetTenantId
  return request({ url: '/management/menu/assignable', method: 'get', params })
}
