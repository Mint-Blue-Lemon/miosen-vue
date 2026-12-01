import { ElMessage, ElMessageBox } from 'element-plus'
import router from '@/router'

/**
 * 后端错误码 → 用户友好提示映射
 * 与后端 Constants.java 保持一致
 */
const ERROR_MESSAGES: Record<number, string> = {
  // HTTP 标准
  400: '请求参数错误',
  401: '未登录或登录已过期',
  403: '没有操作权限',
  404: '请求的资源不存在',
  409: '数据冲突，请刷新后重试',
  422: '请求数据校验失败',
  429: '操作过于频繁，请稍后再试',
  500: '系统内部错误',
  502: '外部服务调用失败，请稍后重试',
  503: '服务暂时不可用',

  // 业务异常 600~699
  600: '操作失败',
  601: '数据已存在，请勿重复提交',
  602: '数据不存在或已被删除',
  603: '当前状态不允许此操作',
  604: '操作次数已达上限',
  605: '余额或配额不足',

  // 参数校验 700~799
  700: '参数校验失败',
  701: '输入格式不正确',
  702: '输入内容长度不合法',
  703: '输入值不在允许范围内',
  704: '密码强度不足',
  705: '两次输入不一致',

  // 认证/客户端 1000~1099
  1000: '验证码错误或发送过于频繁',
  1001: '该账号未激活',
  1002: '新设备需要验证',
  1003: '账号已被禁用，请联系管理员',
  1004: '密码错误次数过多，账号已锁定',
  1005: '登录已过期，请重新登录',

  // 文件/上传 1100~1199
  1100: '文件上传失败',
  1101: '不支持的文件类型',
  1102: '文件大小超出限制',
  1103: '文件不存在或已过期',

  // 第三方服务 1200~1299
  1200: '短信发送失败，请稍后重试',
  1201: '邮件发送失败，请稍后重试',
  1202: '存储服务异常，请稍后重试',
  1203: '支付服务异常',
  1204: 'AI服务调用失败，请稍后重试',
}

/**
 * 获取错误码对应的用户友好提示
 */
export function getErrorMessage(code: number, fallback?: string): string {
  return ERROR_MESSAGES[code] || fallback || `请求失败(${code})`
}

/**
 * 判断是否需要跳转登录页
 */
function shouldRedirectLogin(code: number): boolean {
  return [401, 1005].includes(code)
}

/**
 * 判断是否为需要用户关注的提示（而非系统错误）
 */
function isUserFacingError(code: number): boolean {
  return code >= 600 && code < 1300
}

/**
 * 统一处理后端错误响应
 * @param code 后端错误码
 * @param msg 后端返回的消息（可选，优先使用）
 * @param options 配置项
 */
export function handleErrorCode(
  code: number,
  msg?: string,
  options: {
    /** 是否静默（不弹消息） */
    silent?: boolean
    /** 自定义消息覆盖 */
    customMessage?: string
  } = {}
): void {
  const message = options.customMessage || msg || getErrorMessage(code)

  if (options.silent) return

  // 401/1005 → 跳登录页
  if (shouldRedirectLogin(code)) {
    ElMessage.warning(message)
    setTimeout(() => {
      router.push('/login')
    }, 1500)
    return
  }

  // 403 → 权限提示
  if (code === 403) {
    ElMessage.warning(message)
    return
  }

  // 429 → 频率限制
  if (code === 429) {
    ElMessage.warning(message)
    return
  }

  // 用户操作类错误（600~1299）→ warning
  if (isUserFacingError(code)) {
    ElMessage.warning(message)
    return
  }

  // 系统错误 → error
  ElMessage.error(message)
}
