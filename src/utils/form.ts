import { nextTick } from 'vue'
import type { FormInstance } from 'element-plus'

const validating = new WeakSet<FormInstance>()

/** 校验失败后定位字段，等提交锁释放再聚焦，保留用户已填写的内容。 */
export async function validateForm(form: FormInstance | null | undefined): Promise<boolean> {
  if (!form || validating.has(form)) return false
  validating.add(form)
  let valid = false
  try {
    valid = await form.validate().catch(() => false)
  } finally {
    validating.delete(form)
  }
  if (valid) return true

  await nextTick()
  requestAnimationFrame(() => {
    const root = form.$el as HTMLElement | undefined
    if (!root?.isConnected) return
    if (root.closest('[aria-hidden="true"], [inert]') || (root.checkVisibility && !root.checkVisibility())) return
    const field = root.querySelector<HTMLElement>('.el-form-item.is-error')
    if (!field) return
    field.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'auto' })
    field.querySelector<HTMLElement>(
      'input:not(:disabled):not([type="hidden"]), textarea:not(:disabled), [tabindex="0"]:not([aria-disabled="true"])',
    )?.focus({ preventScroll: true })
  })
  return false
}
