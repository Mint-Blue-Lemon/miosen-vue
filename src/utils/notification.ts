export interface NotificationItem {
  id: number | string
  title: string
  content: string
  isRead: number
  type?: string | number
  linkType?: string
  linkValue?: string
  createTime?: string
}

export function normalizeReadFlag(value: unknown): number {
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0
}

export function normalizeNotification(value: unknown): NotificationItem | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  if (typeof item.id !== 'number' && typeof item.id !== 'string') return null
  return {
    id: item.id,
    title: String(item.title ?? ''),
    content: String(item.content ?? ''),
    isRead: normalizeReadFlag(item.isRead),
    type: typeof item.type === 'number' || typeof item.type === 'string' ? item.type : undefined,
    linkType: typeof item.linkType === 'string' ? item.linkType : undefined,
    linkValue: typeof item.linkValue === 'string' ? item.linkValue : undefined,
    createTime: typeof item.createTime === 'string' ? item.createTime : undefined,
  }
}

export const NOTIFICATIONS_CHANGED = 'notifications:changed'
export function announceNotificationsChanged(source?: object) {
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED, { detail: source }))
}
