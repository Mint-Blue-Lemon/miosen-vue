import { describe, expect, it } from 'vitest'
import { DEFAULT_AUTHENTICATED_PATH, resolveInternalRedirect } from '../redirect'

describe('resolveInternalRedirect', () => {
  it('keeps same-origin paths including query and hash', () => {
    expect(resolveInternalRedirect('/user?page=1#top')).toBe('/user?page=1#top')
  })

  it('falls back to the console home when no target is provided', () => {
    expect(resolveInternalRedirect(undefined)).toBe(DEFAULT_AUTHENTICATED_PATH)
    expect(resolveInternalRedirect('')).toBe(DEFAULT_AUTHENTICATED_PATH)
    expect(resolveInternalRedirect(123)).toBe(DEFAULT_AUTHENTICATED_PATH)
  })

  it('rejects absolute and protocol-relative urls', () => {
    expect(resolveInternalRedirect('https://evil.example')).toBe(DEFAULT_AUTHENTICATED_PATH)
    expect(resolveInternalRedirect('//evil.example/home')).toBe(DEFAULT_AUTHENTICATED_PATH)
    expect(resolveInternalRedirect('/\\evil.example')).toBe(DEFAULT_AUTHENTICATED_PATH)
  })

  it('rejects control characters used to bypass the prefix check', () => {
    expect(resolveInternalRedirect('/\thome')).toBe(DEFAULT_AUTHENTICATED_PATH)
    expect(resolveInternalRedirect('/home\nSet-Cookie: x=1')).toBe(DEFAULT_AUTHENTICATED_PATH)
  })

  it('falls back instead of looping back to the login page', () => {
    expect(resolveInternalRedirect('/login')).toBe(DEFAULT_AUTHENTICATED_PATH)
    expect(resolveInternalRedirect('/login?redirect=/home')).toBe(DEFAULT_AUTHENTICATED_PATH)
  })

  it('rejects encoded redirects, path traversal and login loops', () => {
    expect(resolveInternalRedirect('/%2Fevil.example')).toBe(DEFAULT_AUTHENTICATED_PATH)
    expect(resolveInternalRedirect('/%5Cevil.example')).toBe(DEFAULT_AUTHENTICATED_PATH)
    expect(resolveInternalRedirect('/user/%2e%2e/login')).toBe(DEFAULT_AUTHENTICATED_PATH)
    expect(resolveInternalRedirect('/%6Cogin/')).toBe(DEFAULT_AUTHENTICATED_PATH)
  })

  it('supports a custom fallback for non-login callers', () => {
    expect(resolveInternalRedirect(null, '/person')).toBe('/person')
  })
})
