import request from '@/utils/request'
import type { AxiosResponse } from 'axios'

/** 查询我的导出任务列表 */
export function getMyExportTasks(limit = 20) {
  return request({ url: '/management/export/my-tasks', method: 'get', params: { limit }, meta: { silent: true } })
}

/** 查询单个任务状态 */
export function getExportTaskStatus(taskId: number) {
  return request({ url: `/management/export/status/${taskId}`, method: 'get', meta: { silent: true } })
}

/** 下载导出文件 */
export function downloadExportFile(taskId: number): Promise<AxiosResponse<Blob>> {
  return request({ url: `/management/export/download/${taskId}`, method: 'get', responseType: 'blob', meta: { silent: true } })
}

/** 取消导出任务 */
export function cancelExportTask(taskId: number) {
  return request({ url: `/management/export/cancel/${taskId}`, method: 'post' })
}

/** 删除导出任务 */
export function deleteExportTask(taskId: number) {
  return request({ url: `/management/export/${taskId}`, method: 'delete' })
}
