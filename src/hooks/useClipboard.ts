import { onScopeDispose, shallowRef } from 'vue'
import { ElMessage } from 'element-plus'

/**
 * 剪贴板复制
 *
 * @example
 * const { copy, copied } = useClipboard()
 * copy('要复制的文本')
 */
export function useClipboard() {
  const copied = shallowRef(false)
  let timer: ReturnType<typeof setTimeout> | null = null

  async function copy(text: string, showMessage = true): Promise<boolean> {
    try {
      let written = false
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(text)
          written = true
        } catch { /* 浏览器拒绝新接口时，继续尝试兼容方式。 */ }
      }
      if (!written) {
        const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null
        const selection = document.getSelection()
        const ranges = selection ? Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index).cloneRange()) : []
        const textarea = document.createElement('textarea')
        textarea.value = text
        textarea.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0'
        textarea.readOnly = true
        document.body.appendChild(textarea)
        try {
          textarea.select()
          if (!document.execCommand('copy')) throw new Error('浏览器未允许复制')
        } finally {
          textarea.remove()
          focused?.focus({ preventScroll: true })
          if (selection) {
            selection.removeAllRanges()
            ranges.forEach(range => selection.addRange(range))
          }
        }
      }

      copied.value = true
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => { copied.value = false }, 2000)

      if (showMessage) {
        ElMessage.success('已复制到剪贴板')
      }
      return true
    } catch {
      if (showMessage) {
        ElMessage.error('复制失败，请手动复制')
      }
      return false
    }
  }

  onScopeDispose(() => { if (timer) clearTimeout(timer) })

  return { copy, copied }
}
