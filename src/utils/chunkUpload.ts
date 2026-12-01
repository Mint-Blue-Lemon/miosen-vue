import request from '@/utils/request'

export interface DirectUploadPolicy {
  accessId: string
  policy: string
  signature: string
  dir: string
  host: string
  expire: string
  fileUrl?: string
  fileUUID?: string
  objectKey?: string
}

export interface ChunkConfig {
  chunkThreshold: number
  chunkSize: number
}

export interface InitResult {
  uploadId: string
  chunkSize: number
  totalChunks: number
  fileName: string
  fileSize: number
}

export interface UploadProgress {
  chunkIndex: number
  uploaded: number
  totalChunks: number
  completed: boolean
  percent: number
}

/** 获取分片配置 */
export async function getChunkConfig(): Promise<ChunkConfig> {
  const res = await request({ url: '/common/file/chunk/config', method: 'get' })
  return res.data
}

/** 初始化分片上传 */
export async function initChunkUpload(fileName: string, fileSize: number): Promise<InitResult> {
  const res = await request({ url: '/common/file/chunk/init', method: 'post', data: { fileName, fileSize } })
  return res.data
}

/** 上传单个分片 */
export async function uploadChunk(
  uploadId: string,
  chunkIndex: number,
  totalChunks: number,
  fileName: string,
  fileSize: number,
  chunk: Blob
): Promise<UploadProgress> {
  const formData = new FormData()
  formData.append('uploadId', uploadId)
  formData.append('chunkIndex', chunkIndex.toString())
  formData.append('totalChunks', totalChunks.toString())
  formData.append('fileName', fileName)
  formData.append('fileSize', fileSize.toString())
  formData.append('file', chunk, `${fileName}.part${chunkIndex}`)

  const res = await request({
    url: '/common/file/chunk/upload',
    method: 'post',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return { ...res.data, percent: Math.round((res.data.uploaded / totalChunks) * 100) }
}

/**
 * 获取直传凭证。后端在默认存储为 OSS/COS/MinIO 时返回凭证；
 * 默认存储为 local（服务器中转）时接口返回业务错误，调用方回退到普通上传。
 */
export async function getDirectUploadPolicy(): Promise<DirectUploadPolicy | null> {
  try {
    const res = await request({ url: '/common/file/upload-policy', method: 'get' })
    const data = res?.data ?? res
    if (!data || !data.host || !data.policy || !data.signature) return null
    return data as DirectUploadPolicy
  } catch {
    return null
  }
}

/** 记录直传文件到数据库 */
export async function recordDirectUpload(data: { url: string; name: string; type?: string; size: number }) {
  return request({ url: '/common/file/record', method: 'post', data })
}

/** 上传到云存储（OSS/COS/MinIO POST 直传） */
async function directCloudUpload(
  file: File,
  policy: DirectUploadPolicy,
  onProgress?: (percent: number) => void
): Promise<{ url: string }> {
  const objectKey = policy.objectKey
    || (policy.dir + (policy.fileUUID ? policy.fileUUID : file.name))
  const formData = new FormData()
  formData.append('key', objectKey)
  formData.append('OSSAccessKeyId', policy.accessId)
  formData.append('policy', policy.policy)
  formData.append('signature', policy.signature)
  formData.append('success_action_status', '200')
  formData.append('file', file, file.name)

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', policy.host, true)
    xhr.upload.onprogress = (e) => {
      if (onProgress && e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve()
      else reject(new Error(`云存储上传失败（HTTP ${xhr.status}）`))
    }
    xhr.onerror = () => reject(new Error('云存储上传失败，请检查网络或 OSS 跨域配置'))
    xhr.send(formData)
  })

  const url = policy.fileUrl || buildCloudUrl(policy, objectKey)
  try {
    await recordDirectUpload({ url, name: file.name, type: file.type, size: file.size })
  } catch (e) {
    // 记录失败不影响文件已上传成功，交由文件管理页后续清理。
    console.warn('记录直传文件失败', e)
  }
  return { url }
}

function buildCloudUrl(policy: DirectUploadPolicy, objectKey: string): string {
  const host = policy.host.endsWith('/') ? policy.host.slice(0, -1) : policy.host
  return `${host}/${objectKey}`
}

/** 查询已上传分片（断点续传） */
export async function getUploadedChunks(uploadId: string): Promise<number[]> {
  const res = await request({ url: `/common/file/chunk/uploaded/${uploadId}`, method: 'get' })
  return res.data.uploaded || []
}

/** 合并分片 */
export async function mergeChunks(uploadId: string, fileName: string, fileSize: number) {
  const res = await request({
    url: '/common/file/chunk/merge',
    method: 'post',
    data: { uploadId, fileName, fileSize },
  })
  return res.data
}

/** 取消分片上传 */
export async function cancelChunkUpload(uploadId: string) {
  return request({ url: `/common/file/chunk/cancel/${uploadId}`, method: 'delete' })
}

/**
 * 智能上传：小文件直接上传，大文件分片上传
 */
export async function smartUpload(
  file: File,
  options?: {
    onProgress?: (percent: number) => void
    directUploadUrl?: string  // 普通上传的 URL
  }
): Promise<{ url: string; fileId?: number }> {
  const config = await getChunkConfig()

  // 小于阈值时优先尝试云存储直传（OSS/COS/MinIO），失败或未配置则回退服务器中转
  if (file.size < config.chunkThreshold) {
    const policy = await getDirectUploadPolicy()
    if (policy) {
      return directCloudUpload(file, policy, options?.onProgress)
    }
    return directUpload(file, options?.directUploadUrl, options?.onProgress)
  }

  // 大于阈值，走分片上传
  return chunkedUpload(file, config, options?.onProgress)
}

/** 普通上传 */
async function directUpload(
  file: File,
  url = '/common/file/upload',
  onProgress?: (percent: number) => void
): Promise<{ url: string }> {
  const formData = new FormData()
  formData.append('file', file)
  const res = await request({
    url,
    method: 'post',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e: any) => {
      if (onProgress && e.total) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    },
  })
  return { url: res.data || res }
}

/** 分片上传 */
async function chunkedUpload(
  file: File,
  config: ChunkConfig,
  onProgress?: (percent: number) => void
): Promise<{ url: string; fileId?: number }> {
  // 初始化
  const init = await initChunkUpload(file.name, file.size)
  const { uploadId, chunkSize, totalChunks } = init

  // 查询已上传分片（断点续传）
  const uploaded = await getUploadedChunks(uploadId)
  const uploadedSet = new Set(uploaded)

  // 逐片上传
  let completedCount = uploadedSet.size
  for (let i = 0; i < totalChunks; i++) {
    if (uploadedSet.has(i)) continue

    const start = i * chunkSize
    const end = Math.min(start + chunkSize, file.size)
    const chunk = file.slice(start, end)

    await uploadChunk(uploadId, i, totalChunks, file.name, file.size, chunk)
    completedCount++
    onProgress?.(Math.round((completedCount / totalChunks) * 90)) // 90% 留给合并
  }

  // 合并
  onProgress?.(95)
  const result = await mergeChunks(uploadId, file.name, file.size)
  onProgress?.(100)

  return { url: result.url, fileId: result.fileId }
}
