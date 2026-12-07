import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ request: vi.fn(), post: vi.fn() }))
vi.mock('@/utils/request', () => ({ default: mocks.request }))
vi.mock('axios', () => ({ default: { post: mocks.post, defaults: { transformResponse: [] } } }))

import { smartUpload } from '../chunkUpload'

const policy = { accessId: 'test-id', host: 'https://bucket.example.invalid', policy: 'test-policy',
  signature: 'test-signature', dir: 'test/', objectKey: 'test/object', fileUrl: 'https://cdn.example.invalid/object' }

describe('storage upload routing', () => {
  beforeEach(() => {
    mocks.request.mockReset()
    mocks.post.mockReset().mockResolvedValue({ status: 200 })
  })

  it('uses a normal local-storage response without a failed policy probe', async () => {
    mocks.request.mockImplementation(async (config: any) => {
      if (config.url.endsWith('/upload-policy')) return { data: { uploadMode: 'server' } }
      if (config.url.endsWith('/chunk/config')) return { data: { chunkThreshold: 10, chunkSize: 5 } }
      if (config.url.endsWith('/file/upload')) return { data: '/common/file/test.txt' }
      throw new Error(`Unexpected request: ${config.url}`)
    })
    await expect(smartUpload(new File(['small'], 'test.txt'))).resolves.toEqual({ url: '/common/file/test.txt' })
  })

  it('propagates policy failures instead of silently changing the storage route', async () => {
    mocks.request.mockImplementation(async (config: any) => {
      if (config.url.endsWith('/upload-policy')) throw new Error('credentials unavailable')
      if (config.url.endsWith('/chunk/config')) return { data: { chunkThreshold: 10, chunkSize: 5 } }
      return { data: '/unexpected/server-upload' }
    })
    await expect(smartUpload(new File(['small'], 'test.txt'))).rejects.toThrow('credentials unavailable')
    expect(mocks.request.mock.calls.some(([config]) => config.url.endsWith('/file/upload'))).toBe(false)
  })

  it('uploads large cloud files directly and records them before reporting success', async () => {
    const file = new File(['large cloud file'], 'test.txt')
    mocks.request.mockImplementation(async (config: any) => {
      if (config.url.endsWith('/upload-policy')) return { data: policy }
      if (config.url.endsWith('/record')) return { data: policy.fileUrl }
      if (config.url.endsWith('/chunk/config')) return { data: { chunkThreshold: 10, chunkSize: 5 } }
      throw new Error(`Unexpected request: ${config.url}`)
    })
    await expect(smartUpload(file)).resolves.toEqual({ url: policy.fileUrl })
    expect(mocks.post).toHaveBeenCalledOnce()
    expect(mocks.request).toHaveBeenCalledWith(expect.objectContaining({ url: '/common/file/upload-policy', params: { fileSize: file.size } }))
    expect(mocks.request).toHaveBeenCalledWith(expect.objectContaining({ url: '/common/file/record', data: expect.objectContaining({ name: file.name, size: file.size }) }))
  })

  it('does not claim success when the cloud file record cannot be saved', async () => {
    mocks.request.mockImplementation(async (config: any) => {
      if (config.url.endsWith('/upload-policy')) return { data: policy }
      if (config.url.endsWith('/record')) throw new Error('record unavailable')
      if (config.url.endsWith('/chunk/config')) return { data: { chunkThreshold: 100 } }
      throw new Error(`Unexpected request: ${config.url}`)
    })
    await expect(smartUpload(new File(['small'], 'test.txt'))).rejects.toThrow('record unavailable')
  })
})
