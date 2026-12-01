import { describe, expect, it } from 'vitest'
import { resolveFileUrl } from '@/utils/fileUrl'

describe('resolveFileUrl', () => {
  it('converts legacy local gateway URLs to a same-origin path', () => {
    expect(resolveFileUrl('http://localhost:5001/common/file/avatar.png', 'https://example.com'))
      .toBe('/common/file/avatar.png')
    expect(resolveFileUrl('http://127.0.0.1:5001/common/file/avatar.png?x=1', 'https://example.com'))
      .toBe('/common/file/avatar.png?x=1')
  })

  it('keeps relative and external URLs unchanged', () => {
    expect(resolveFileUrl('/common/file/avatar.png')).toBe('/common/file/avatar.png')
    expect(resolveFileUrl('https://cdn.example.com/avatar.png')).toBe('https://cdn.example.com/avatar.png')
  })

  it('does not rewrite local URLs on another port or another path', () => {
    expect(resolveFileUrl('http://localhost:8080/file/a.png')).toBe('http://localhost:8080/file/a.png')
    expect(resolveFileUrl('http://localhost:5001/messaging/a.png')).toBe('http://localhost:5001/messaging/a.png')
  })
})
