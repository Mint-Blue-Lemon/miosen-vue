import request from '@/utils/request'
import axios, { type AxiosProgressEvent } from 'axios'
import { resolveSafeExternalUrl } from '@/utils/safeExternalUrl'

export function uploadFile(data: FormData, onUploadProgress?: (event: AxiosProgressEvent) => void) {
  const transforms = axios.defaults.transformResponse
  return request({ url: '/common/file/upload', method: 'post', data, onUploadProgress,
    transformResponse: [
      ...(Array.isArray(transforms) ? transforms : transforms ? [transforms] : []),
      (value: unknown) => {
        // 兼容既有纯 URL 响应，JSON 错误仍交给公共请求层处理。
        if (typeof value === 'string'
          && (value.startsWith('/common/file/') || /^https?:\/\//i.test(value))
          && resolveSafeExternalUrl(value)) return { code: 200, data: value }
        return value
      },
    ],
  })
}

/** 获取直传凭证；本地存储返回 uploadMode=server。 */
export function getUploadPolicy(fileSize: number) {
  return request({ url: '/common/file/upload-policy', method: 'get', params: { fileSize } })
}

/** 记录直传文件URL到数据库 */
export function recordFile(data: { url: string; name?: string; type?: string; size?: number }) {
  return request({ url: '/common/file/record', method: 'post', data })
}

export function updateFile(data: any) {
  return request({ url: '/common/file/update', method: 'post', data })
}

export function getFilePage(params: any) {
  return request({ url: '/common/file/page', method: 'get', params })
}

export function deleteFile(id: number) {
  return request({ url: `/common/file/${id}`, method: 'delete' })
}

export function deleteFileBatch(ids: number[]) {
  return request({ url: '/common/file/del/batch', method: 'post', data: ids })
}

export function getFileReferences(id: number) {
  return request({ url: `/common/file/${id}/references`, method: 'get' })
}

export function triggerFileGc() {
  return request({ url: '/common/file/gc', method: 'post' })
}
