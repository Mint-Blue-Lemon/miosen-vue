import { describe, expect, it, vi } from 'vitest'
import { isEditableTarget, runOnEnter } from '../keyboard'

describe('keyboard interaction', () => {
  it.each([{ isComposing: true }, { keyCode: 229 }, { repeat: true }])('does not submit while composing or holding Enter: %j', options => {
    const action = vi.fn()
    const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, ...options })
    runOnEnter(event, action)
    expect(action).not.toHaveBeenCalled()
  })

  it('performs one action and prevents an implicit native form submit', () => {
    const action = vi.fn()
    const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true })
    runOnEnter(event, action)
    runOnEnter(event, action)
    expect(action).toHaveBeenCalledTimes(1)
    expect(event.defaultPrevented).toBe(true)
  })

  it('recognizes nested editable content and combobox controls', () => {
    const editor = document.createElement('div')
    editor.contentEditable = 'true'
    editor.setAttribute('contenteditable', 'true')
    editor.innerHTML = '<span>正在编辑</span>'
    expect(isEditableTarget(editor.firstElementChild)).toBe(true)
    const select = document.createElement('div')
    select.setAttribute('role', 'combobox')
    expect(isEditableTarget(select)).toBe(true)
    expect(isEditableTarget(document.createElement('button'))).toBe(false)
  })
})
