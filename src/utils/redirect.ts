/**
 * 登录后的站内跳转解析。
 *
 * 只接受以单个 `/` 开头的站内路径，拒绝 `//evil.com`、`/\evil.com` 这类
 * 会被浏览器当成外部地址的写法，避免开放重定向；同时拒绝空值和登录页
 * 自身，防止跳转成环。
 */
export const DEFAULT_AUTHENTICATED_PATH = '/home'

export function resolveInternalRedirect(
  value: unknown,
  fallback: string = DEFAULT_AUTHENTICATED_PATH,
): string {
  if (typeof value !== 'string') return fallback

  const target = value.trim()
  if (!target.startsWith('/')) return fallback
  if (target.startsWith('//') || target.includes('\\')) return fallback
  // 控制字符可以绕过前缀判断，直接拒绝。
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(target)) return fallback

  const path = target.split(/[?#]/, 1)[0] ?? ''
  let decodedPath: string
  try {
    decodedPath = decodeURIComponent(path)
  } catch {
    return fallback
  }
  if (decodedPath.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(decodedPath) ||
      decodedPath.split('/').some(segment => segment === '.' || segment === '..') ||
      /^\/login\/?$/i.test(decodedPath)) {
    return fallback
  }

  return target
}
