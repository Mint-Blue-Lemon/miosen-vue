import { getToken } from '@/utils/auth'
import { smartUpload } from '@/utils/chunkUpload'

/**
 * 统一上传函数
 * - 小文件：普通上传
 * - 大文件：自动分片上传
 */
export async function unifiedUpload(
  file: File,
  options?: {
    onProgress?: (percent: number) => void
  }
): Promise<string> {
  return smartUpload(file, {
    onProgress: options?.onProgress,
    directUploadUrl: '/common/file/upload',
  }).then(res => res.url)
}

/**
 * 保留给未来扩展的普通上传
 */
export async function serverUpload(file: File): Promise<string> {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch('/common/file/upload', {
    method: 'POST',
    headers: { Authorization: getToken() || '' },
    body: formData,
  })

  if (!response.ok) {
    throw new Error('上传失败')
  }

  return await response.text()
}
