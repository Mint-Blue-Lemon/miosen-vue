import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FormInstance } from 'element-plus'
import { validateForm } from '../form'

afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals() })

describe('form validation feedback', () => {
  it('prevents a second submit while the same form is still validating', async () => {
    let resolve!: (value: boolean) => void
    const validate = vi.fn(() => new Promise<boolean>(done => { resolve = done }))
    const form = { validate } as unknown as FormInstance
    const first = validateForm(form)
    expect(await validateForm(form)).toBe(false)
    expect(validate).toHaveBeenCalledTimes(1)
    resolve(true)
    expect(await first).toBe(true)
  })

  it('focuses the first invalid field after the submit lock is released', async () => {
    let frame!: FrameRequestCallback
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 1 })
    const root = document.createElement('form')
    root.innerHTML = '<div class="el-form-item is-error"><input disabled value="保留输入"></div><div class="el-form-item is-error"><input></div>'
    document.body.append(root)
    const field = root.firstElementChild as HTMLElement
    field.scrollIntoView = vi.fn()
    const form = { $el: root, validate: vi.fn().mockRejectedValue({ name: '请输入名称' }) } as unknown as FormInstance
    expect(await validateForm(form)).toBe(false)
    const input = root.querySelector('input')!
    input.disabled = false
    frame(0)
    expect(document.activeElement).toBe(input)
    expect(input.value).toBe('保留输入')
    expect(field.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'nearest' }))
  })

  it('does not submit a missing form or steal focus from a closed form', async () => {
    expect(await validateForm(null)).toBe(false)
    let frame!: FrameRequestCallback
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 1 })
    const root = document.createElement('form')
    root.innerHTML = '<div class="el-form-item is-error"><input></div>'
    const focus = vi.spyOn(root.querySelector('input')!, 'focus')
    await validateForm({ $el: root, validate: vi.fn().mockResolvedValue(false) } as unknown as FormInstance)
    frame(0)
    expect(focus).not.toHaveBeenCalled()
  })
})
