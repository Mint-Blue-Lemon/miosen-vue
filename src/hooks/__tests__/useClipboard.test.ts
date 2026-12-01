import { effectScope } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useClipboard } from '../useClipboard'

const messages = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('element-plus', () => ({ ElMessage: messages }))

afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = ''; vi.clearAllMocks() })

describe('clipboard feedback', () => {
  it('falls back after a clipboard permission rejection and restores focus', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
    const fallback = vi.fn(() => true)
    Object.defineProperty(document, 'execCommand', { configurable: true, value: fallback })
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    const scope = effectScope()
    const clipboard = scope.run(useClipboard)!
    expect(await clipboard.copy('测试内容')).toBe(true)
    expect(fallback).toHaveBeenCalledWith('copy')
    expect(document.activeElement).toBe(input)
    expect(document.querySelector('textarea')).toBeNull()
    expect(messages.success).toHaveBeenCalledTimes(1)
    scope.stop()
  })

  it('never reports success when the compatibility API refuses to copy', async () => {
    vi.stubGlobal('navigator', {})
    Object.defineProperty(document, 'execCommand', { configurable: true, value: vi.fn(() => false) })
    const scope = effectScope()
    const clipboard = scope.run(useClipboard)!
    expect(await clipboard.copy('测试内容')).toBe(false)
    expect(messages.success).not.toHaveBeenCalled()
    expect(messages.error).toHaveBeenCalledTimes(1)
    expect(clipboard.copied.value).toBe(false)
    expect(document.querySelector('textarea')).toBeNull()
    scope.stop()
  })
})
