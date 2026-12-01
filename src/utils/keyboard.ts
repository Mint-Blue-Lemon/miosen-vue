export function isComposingEvent(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229 || event.key === 'Process'
}

export function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(
    target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="combobox"]'),
  )
}

export function runOnEnter(event: KeyboardEvent, action: () => unknown) {
  if (event.defaultPrevented || event.repeat || isComposingEvent(event)) return
  event.preventDefault()
  return action()
}
