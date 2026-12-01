/**
 * 解析通知等外部跳转地址，只允许网页协议。
 */
export function resolveSafeExternalUrl(value: string, baseUrl = window.location.origin): string | null {
  try {
    const url = new URL(value, baseUrl)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.href
  } catch {
    return null
  }
}
