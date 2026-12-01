export const EXPORT_TASK_CREATED_EVENT = 'export-task-created'

/**
 * 通知全局导出任务浮窗刷新
 * 任何业务页面创建导出任务后都应调用
 */
export function notifyExportTaskCreated() {
  window.dispatchEvent(new Event(EXPORT_TASK_CREATED_EVENT))
}
