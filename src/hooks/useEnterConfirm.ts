import { computed } from 'vue'
import { useAppStore } from '@/stores'
import { isComposingEvent } from '@/utils/keyboard'

/**
 * 回车确认偏好
 *
 * @example
 * // 搜索框
 * const { onEnter } = useEnterConfirm()
 * <el-input @keydown.enter="onEnter(handleSearch, $event)" />
 *
 * // 弹窗表单
 * const { onEnter } = useEnterConfirm()
 * <el-dialog @keydown.enter="enterHandler(handleSubmit)($event)">
 */
export function useEnterConfirm() {
  const appStore = useAppStore()

  const enabled = computed(() => appStore.enterToConfirm)

  /**
   * 回车时执行回调（受偏好开关控制）
   * 开关关闭时不做任何事，由用户手动点击按钮
   */
  function onEnter(fn: () => void, event?: KeyboardEvent) {
    if (!appStore.enterToConfirm || (event && (isComposingEvent(event) || event.repeat))) return
    event?.preventDefault()
    fn()
  }

  /**
   * 直接绑定到 @keydown.enter 的处理器
   * 自动读取偏好，无需手动判断
   */
  function enterHandler(fn: () => void) {
    return (e: KeyboardEvent) => {
      if (!appStore.enterToConfirm || isComposingEvent(e) || e.repeat || e.defaultPrevented) return
      // 避免在 textarea 中误触
      const target = e.target as HTMLElement
      if (target.tagName === 'TEXTAREA' || target.isContentEditable
        || target.closest('[role="combobox"], [role="listbox"]') || e.shiftKey) return
      e.preventDefault()
      fn()
    }
  }

  return { enabled, onEnter, enterHandler }
}
