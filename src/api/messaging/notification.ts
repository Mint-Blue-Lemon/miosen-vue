import request from '@/utils/request'

export function getNotifications(params: any) {
  return request({ url: '/messaging/notification/list', method: 'get', params, meta: { silent: true } })
}

export function getUnreadCount() {
  return request({ url: '/messaging/notification/unread/count', method: 'get', meta: { silent: true } })
}

export function markAsRead(id: number | string) {
  return request({ url: `/messaging/notification/read/${id}`, method: 'put', meta: { silent: true } })
}

export function markAllAsRead() {
  return request({ url: '/messaging/notification/read/all', method: 'put', meta: { silent: true } })
}

export function deleteNotification(id: number | string) {
  return request({ url: `/messaging/notification/${id}`, method: 'delete', meta: { silent: true } })
}
