import { smartUpload } from '@/utils/chunkUpload'

/**
 * 统一上传函数
 * - 云存储：使用直传策略
 * - 本地存储：按大小选择普通或分片上传
 */
export async function unifiedUpload(
  file: File,
  options?: {
    onProgress?: (percent: number) => void
  }
): Promise<string> {
  return smartUpload(file, {
    onProgress: options?.onProgress,
  }).then(res => res.url)
}
