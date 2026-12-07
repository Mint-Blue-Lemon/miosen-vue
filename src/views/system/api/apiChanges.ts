export const API_CHANGE_LABELS: Record<string, string> = {
  BASELINE: '初始基线', ADDED: '新增接口', METADATA: '说明变更',
  COMPATIBLE: '结构变更', BREAKING: '不兼容变更', REVIEW: '待核对',
  REMOVED: '已移除', VERSION_REMOVED: '版本移除', RESTORED: '重新出现',
}

export function changeTone(type?: string): 'info' | 'success' | 'warning' | 'danger' {
  if (type === 'BREAKING' || type === 'REMOVED') return 'danger'
  if (type === 'REVIEW' || type === 'RESTORED' || type === 'VERSION_REMOVED') return 'warning'
  if (type === 'ADDED' || type === 'COMPATIBLE') return 'success'
  return 'info'
}

export function parseChanges(json: string): { field: string; before: string; after: string }[] {
  try {
    const values: unknown = JSON.parse(json)
    return Array.isArray(values) ? values.filter(value => value && typeof value.field === 'string'
      && typeof value.before === 'string' && typeof value.after === 'string') : []
  } catch { return [] }
}
