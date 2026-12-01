import request from '@/utils/request'

export function getUserMenus(userId: number) {
  return request({ url: `/management/userMenu/${userId}`, method: 'get' })
}

export function getRoleMenusByUserId(userId: number) {
  return request({ url: `/management/userMenu/${userId}/role-menus`, method: 'get' })
}

export function getValidUserMenus(userId: number) {
  return request({ url: `/management/userMenu/${userId}/valid`, method: 'get' })
}

export function saveUserMenus(userId: number, data: any[]) {
  return request({ url: `/management/userMenu/${userId}`, method: 'post', data })
}

export function deleteUserMenu(id: number) {
  return request({ url: `/management/userMenu/${id}`, method: 'delete' })
}
