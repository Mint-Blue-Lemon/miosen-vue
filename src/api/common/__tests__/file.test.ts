import { beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/utils/request', () => ({ default: request }))
import { uploadFile } from '../file'

describe('legacy upload responses', () => {
  beforeEach(() => request.mockReset())

  function normalize(value: unknown) {
    uploadFile(new FormData())
    const transforms = request.mock.lastCall![0].transformResponse
    return transforms.at(-1)(value)
  }

  it.each(['/common/file/download/test.png', 'https://bucket.example.invalid/test.png'])(
    'adapts the existing URL response %s', url => {
      expect(normalize(url)).toEqual({ code: 200, data: url })
    })

  it.each(['<html>502 Bad Gateway</html>', 'javascript:alert(1)', '', { code: 400, msg: 'invalid file' }])(
    'keeps invalid responses and business failures for the common validator', value => {
      expect(normalize(value)).toEqual(value)
    })
})
