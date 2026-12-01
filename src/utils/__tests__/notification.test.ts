import { describe, expect, it, vi } from 'vitest'
import { announceNotificationsChanged, normalizeNotification, normalizeReadFlag, NOTIFICATIONS_CHANGED } from '../notification'

describe('notification payloads', () => {
  it('recognizes boolean, numeric and string read states without treating zero as read', () => {
    for (const value of [true, 1, '1', 'true']) expect(normalizeReadFlag(value)).toBe(1)
    for (const value of [false, 0, '0', 'false', undefined]) expect(normalizeReadFlag(value)).toBe(0)
  })

  it('keeps large string identifiers and rejects records without an identifier', () => {
    expect(normalizeNotification({ id: '9123456789012345678', isRead: '0', content: '<b>正文</b>' }))
      .toMatchObject({ id: '9123456789012345678', isRead: 0, content: '<b>正文</b>' })
    expect(normalizeNotification({ title: '无编号' })).toBeNull()
    expect(normalizeNotification(null)).toBeNull()
  })

  it('broadcasts changes with the origin so a view can avoid refreshing twice', () => {
    const source = {}
    const listener = vi.fn()
    window.addEventListener(NOTIFICATIONS_CHANGED, listener)
    try {
      announceNotificationsChanged(source)
      expect(listener).toHaveBeenCalledTimes(1)
      expect(listener.mock.calls[0]![0].detail).toBe(source)
    } finally {
      window.removeEventListener(NOTIFICATIONS_CHANGED, listener)
    }
  })
})
