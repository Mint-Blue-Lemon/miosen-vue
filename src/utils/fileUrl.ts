/**
 * 将后端历史数据中的本机文件地址转换为当前站点可访问的地址。
 *
 * 旧版本会把上传域名写成 http://localhost:5001/common，其他设备打开时
 * 会错误地请求自己的 localhost。只归一化这类明确的本地网关地址，保留
 * 正常的外部对象存储 URL。
 */
export function resolveFileUrl(
  value: string | null | undefined,
  origin = window.location.origin,
): string {
  const source = value?.trim()
  if (!source) return ''

  try {
    const url = new URL(source, origin)
    const isLocalGateway =
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
      url.port === '5001' &&
      url.pathname.startsWith('/common/')

    if (isLocalGateway) {
      return `${url.pathname}${url.search}${url.hash}`
    }
  } catch {
    return source
  }

  return source
}
