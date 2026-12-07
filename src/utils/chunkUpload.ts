import request from '@/utils/request'
import axios from 'axios'
import { getUploadPolicy, recordFile, uploadFile } from '@/api/common/file'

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

async function getDirectUploadPolicy(fileSize: number): Promise<DirectUploadPolicy | null> {
  const res = await getUploadPolicy(fileSize)
  const data = res.data
  if (data?.uploadMode === 'server') return null
  if (!data?.host || !data.policy || !data.signature) throw new Error('上传凭证不完整，请检查存储配置')
  return data as DirectUploadPolicy
}

/** OSS 请求使用独立 Axios 调用，不附带平台认证信息。 */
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

  await axios.post(policy.host, formData, {
    timeout: 120000,
    onUploadProgress: event => {
      if (event.total) onProgress?.(Math.round((event.loaded / event.total) * 95))
    },
  })

  const url = policy.fileUrl || buildCloudUrl(policy, objectKey)
  await recordFile({ url, name: file.name, type: file.type, size: file.size })
  onProgress?.(100)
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
  }
): Promise<{ url: string; fileId?: number }> {
  const policy = await getDirectUploadPolicy(file.size)
  if (policy) return directCloudUpload(file, policy, options?.onProgress)

  const config = await getChunkConfig()
  if (file.size < config.chunkThreshold) {
    return directUpload(file, options?.onProgress)
  }

  // 大于阈值，走分片上传
  return chunkedUpload(file, config, options?.onProgress)
}

/** 普通上传 */
async function directUpload(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ url: string }> {
  const formData = new FormData()
  formData.append('file', file)
  const res = await uploadFile(formData, event => {
    if (event.total) onProgress?.(Math.round((event.loaded / event.total) * 100))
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
