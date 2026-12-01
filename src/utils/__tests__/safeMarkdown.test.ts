import { describe, expect, it } from 'vitest'
import { renderSafeMarkdown } from '@/utils/safeMarkdown'

describe('renderSafeMarkdown', () => {
  it('escapes untrusted HTML before rendering markdown', () => {
    const result = renderSafeMarkdown('<img src=x onerror="alert(1)">')

    expect(result).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;')
    expect(result).not.toContain('<img')
  })

  it('does not decode pre-encoded HTML into executable markup', () => {
    expect(renderSafeMarkdown('&lt;script&gt;alert(1)&lt;/script&gt;'))
      .toBe('&amp;lt;script&amp;gt;alert(1)&amp;lt;/script&amp;gt;')
  })

  it('keeps supported bold and line-break formatting', () => {
    expect(renderSafeMarkdown('**计划**\n下一步'))
      .toBe('<strong>计划</strong><br>下一步')
  })
})
