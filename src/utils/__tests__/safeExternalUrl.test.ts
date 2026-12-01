import { describe, expect, it } from 'vitest'
import { resolveSafeExternalUrl } from '@/utils/safeExternalUrl'

describe('resolveSafeExternalUrl', () => {
  it('allows absolute and relative web links', () => {
    expect(resolveSafeExternalUrl('https://example.com/task/1', 'https://miosen.test'))
      .toBe('https://example.com/task/1')
    expect(resolveSafeExternalUrl('/notification/1', 'https://miosen.test'))
      .toBe('https://miosen.test/notification/1')
  })

  it('rejects executable and unsupported protocols', () => {
    expect(resolveSafeExternalUrl('javascript:alert(1)', 'https://miosen.test')).toBeNull()
    expect(resolveSafeExternalUrl('data:text/html,hello', 'https://miosen.test')).toBeNull()
  })
})
