import request from '@/utils/request'

export function uploadFile(data: FormData) {
  return request({ url: '/common/file/upload', method: 'post', data, headers: { 'Content-Type': 'multipart/form-data' } })
}

/** 获取直传凭证（OSS/COS/MinIO） */
export function getUploadPolicy() {
  return request({ url: '/common/file/upload-policy', method: 'get' })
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
