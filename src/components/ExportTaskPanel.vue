<template>
  <div class="export-panel">
    <el-popover v-model:visible="visible" placement="bottom-end" trigger="click" :width="360" :popper-style="{ maxWidth: 'calc(100vw - 24px)', padding: '0' }" @show="loadTasks">
      <template #reference>
        <el-button
          text
          circle
          class="export-trigger"
          title="导出任务"
          :aria-label="activeCount ? `导出任务，${activeCount} 个正在处理` : '导出任务'"
          :aria-expanded="visible"
        >
          <el-badge :value="activeCount" :hidden="activeCount === 0" class="export-badge"><el-icon :size="19"><Download /></el-icon></el-badge>
        </el-button>
      </template>
      <section ref="popup" class="export-popup" role="region" aria-label="导出任务">
        <div class="popup-header">
          <span>导出任务</span>
          <el-button text circle size="small" :icon="Close" aria-label="关闭导出任务" @click="visible = false" />
        </div>

        <div class="popup-body" v-loading="loading">
          <el-alert v-if="loadError" :title="loadError" type="warning" :closable="false" show-icon>
            <template #default><el-button link type="primary" @click="loadTasks">重新加载</el-button></template>
          </el-alert>
          <el-empty v-if="tasks.length === 0 && !loading && !loadError" description="暂无导出任务" :image-size="60" />

          <div v-for="task in tasks" :key="task.id" class="task-item" :class="{ 'is-new-task': highlightedTaskId === task.id }">
            <div class="task-info">
              <div class="task-name">{{ task.taskName }}</div>
              <div class="task-meta">
                <el-tag :type="statusType(task.status)" size="small">{{ statusLabel(task.status) }}</el-tag>
                <span v-if="task.status === 'processing'" class="task-progress">
                  {{ task.progress }}%
                </span>
                <span v-if="task.status === 'completed' && task.fileSize" class="task-size">
                  {{ formatSize(task.fileSize) }}
                </span>
              </div>
              <div v-if="task.status === 'failed' && task.errorMsg" class="task-error" :title="task.errorMsg">
                {{ task.errorMsg }}
              </div>
              <!-- 进度条 -->
              <el-progress
                v-if="task.status === 'processing'"
                :percentage="task.progress"
                :stroke-width="4"
                :show-text="false"
                style="margin-top: 4px"
              />
            </div>

            <div class="task-actions">
              <el-button
                v-if="task.status === 'completed'"
                type="primary"
                size="small"
                link
                :loading="downloadingTaskId === task.id"
                :disabled="downloadingTaskId !== null && downloadingTaskId !== task.id"
                @click="handleDownload(task)"
              >
                下载
              </el-button>
              <el-button
                v-if="task.status === 'pending' || task.status === 'processing'"
                type="warning"
                size="small"
                link
                :loading="mutatingTaskId === task.id"
                :disabled="mutatingTaskId !== null"
                @click="handleCancel(task)"
              >
                取消
              </el-button>
              <el-button
                v-if="task.status === 'completed' || task.status === 'failed'"
                type="danger"
                size="small"
                link
                :loading="mutatingTaskId === task.id"
                :disabled="mutatingTaskId !== null"
                @click="handleDelete(task)"
              >
                删除
              </el-button>
            </div>
          </div>
        </div>
      </section>
    </el-popover>
  </div>
</template>

<script setup lang="ts">
import { ref, shallowRef, computed, onMounted, onUnmounted } from 'vue'
import { Download, Close } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import {
  getMyExportTasks,
  downloadExportFile,
  cancelExportTask,
  deleteExportTask,
} from '@/api/management/export'
import { EXPORT_TASK_CREATED_EVENT } from '@/utils/exportTask'

interface ExportTask {
  id: number
  taskName: string
  exportType: string
  status: string
  progress: number
  totalRows: number
  processedRows: number
  fileName: string
  fileSize: number
  errorMsg: string
  createTime: string
}

const visible = ref(false)
const loading = ref(false)
const loadError = ref('')
const tasks = ref<ExportTask[]>([])
const popup = ref<HTMLElement>()
const highlightedTaskId = ref<number | null>(null)
const downloadingTaskId = shallowRef<number | null>(null)
const mutatingTaskId = shallowRef<number | null>(null)
let highlightTimer: ReturnType<typeof setTimeout> | undefined
let mounted = true
let pollTimer: ReturnType<typeof setInterval> | null = null
let loadPromise: Promise<void> | null = null
let loadSequence = 0
let pollInFlight = false

const activeCount = computed(() =>
  tasks.value.filter(t => isActiveStatus(t.status)).length
)

function isActiveStatus(status: string) {
  return status === 'pending' || status === 'processing'
}

function normalizeTask(value: unknown): ExportTask | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Record<string, unknown>
  const id = Number(item.id)
  if (!Number.isFinite(id)) return null
  const progress = Number(item.progress)
  const fileSize = Number(item.fileSize)
  return {
    id,
    taskName: String(item.taskName || item.name || '导出任务'),
    exportType: String(item.exportType || ''),
    status: String(item.status || '').toLowerCase(),
    progress: Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : 0,
    totalRows: Number(item.totalRows) || 0,
    processedRows: Number(item.processedRows) || 0,
    fileName: String(item.fileName || ''),
    fileSize: Number.isFinite(fileSize) ? fileSize : 0,
    errorMsg: String(item.errorMsg || ''),
    createTime: String(item.createTime || ''),
  }
}

function statusType(status: string) {
  const map: Record<string, string> = {
    pending: 'info',
    processing: 'warning',
    completed: 'success',
    failed: 'danger',
  }
  return (map[status] || 'info') as any
}

function statusLabel(status: string) {
  const map: Record<string, string> = {
    pending: '等待中',
    processing: '导出中',
    completed: '已完成',
    failed: '失败',
  }
  return map[status] || status
}

function formatSize(bytes: number) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

async function loadTasks() {
  if (loadPromise) return loadPromise
  const requestSequence = ++loadSequence
  loading.value = true
  loadError.value = ''
  loadPromise = (async () => {
    try {
      const res = await getMyExportTasks(20)
      const payload = res.data as unknown
      const rawTasks: unknown[] = Array.isArray(payload)
        ? payload
        : payload && typeof payload === 'object' && Array.isArray((payload as Record<string, unknown>).records)
        ? (payload as Record<string, unknown>).records as unknown[]
          : payload && typeof payload === 'object' && Array.isArray((payload as Record<string, unknown>).list)
            ? (payload as Record<string, unknown>).list as unknown[]
            : []
      const normalizedTasks = rawTasks.map(normalizeTask).filter((task): task is ExportTask => task !== null)
      if (requestSequence === loadSequence) tasks.value = normalizedTasks
    } catch (error) {
      if (requestSequence === loadSequence) loadError.value = error instanceof Error ? error.message : '导出任务暂时无法加载'
    } finally {
      if (requestSequence === loadSequence) loading.value = false
    }
  })()
  try {
    await loadPromise
  } finally {
    loadPromise = null
  }
}

async function handleDownload(task: ExportTask) {
  if (downloadingTaskId.value !== null) return
  downloadingTaskId.value = task.id
  try {
    const response = await downloadExportFile(task.id)
    const contentType = String(response.headers['content-type'] || response.data.type || '')
    if (contentType.includes('application/json')) {
      let message = '下载失败'
      try {
        const payload = JSON.parse(await response.data.text()) as { msg?: string }
        message = payload.msg || message
      } catch {
        // 服务端错误响应也可能不是合法 JSON。
      }
      ElMessage.error(message)
      return
    }
    const url = URL.createObjectURL(response.data)
    const a = document.createElement('a')
    a.href = url
    a.download = task.fileName || 'export.xlsx'
    a.hidden = true
    // 下载链接留在弹层内，避免原生点击被当成点击外部而关闭任务列表。
    ;(popup.value || document.body).appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '下载失败')
  } finally {
    downloadingTaskId.value = null
  }
}

async function handleCancel(task: ExportTask) {
  if (mutatingTaskId.value !== null) return
  mutatingTaskId.value = task.id
  try {
    await cancelExportTask(task.id)
    ElMessage.success('已取消')
    await loadPromise
    await loadTasks()
    refreshPolling()
  } catch {
    ElMessage.error('取消失败')
  } finally {
    mutatingTaskId.value = null
  }
}

async function handleDelete(task: ExportTask) {
  if (mutatingTaskId.value !== null) return
  mutatingTaskId.value = task.id
  try {
    await deleteExportTask(task.id)
    ElMessage.success('已删除')
    await loadPromise
    await loadTasks()
    refreshPolling()
  } catch {
    ElMessage.error('删除失败')
  } finally {
    mutatingTaskId.value = null
  }
}

/** 轮询活跃任务状态 */
function startPolling() {
  if (pollTimer) return
  pollTimer = setInterval(async () => {
    if (pollInFlight) return
    const hasActive = tasks.value.some(t => isActiveStatus(t.status))
    if (!hasActive) {
      stopPolling()
      return
    }
    pollInFlight = true
    try {
      await loadTasks()
    } finally {
      pollInFlight = false
      if (!tasks.value.some(t => isActiveStatus(t.status))) stopPolling()
    }
  }, 3000)
}

function refreshPolling() {
  if (!mounted) return
  if (activeCount.value > 0) startPolling()
  else stopPolling()
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

/** 监听全局导出事件 */
function handleExportCreated() {
  visible.value = true
  loadTasks().then(() => {
    if (!mounted) return
    const firstTask = tasks.value[0]
    if (firstTask) {
      highlightedTaskId.value = firstTask.id
      if (highlightTimer) clearTimeout(highlightTimer)
      highlightTimer = setTimeout(() => {
        highlightedTaskId.value = null
      }, 3000)
    }
    refreshPolling()
  })
}

onMounted(() => {
  loadTasks().then(() => {
    refreshPolling()
  })
  window.addEventListener(EXPORT_TASK_CREATED_EVENT, handleExportCreated)
})

onUnmounted(() => {
  mounted = false
  loadSequence += 1
  if (highlightTimer) clearTimeout(highlightTimer)
  stopPolling()
  window.removeEventListener(EXPORT_TASK_CREATED_EVENT, handleExportCreated)
})
</script>

<style scoped>
.export-panel {
  display: flex;
  align-items: center;
}
.export-trigger {
  width: 36px;
  height: 36px;
  margin: 0;
  color: var(--text-regular);
}

.export-badge :deep(.el-badge__content) {
  font-size: 10px;
}

.export-popup {
  width: 100%;
  max-height: min(480px, calc(100dvh - 100px));
  background: var(--card-bg);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-light);
  font-weight: 600;
  font-size: 14px;
}

.popup-body {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
  overscroll-behavior: contain;
  padding: 8px;
  max-height: 400px;
}

.task-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 10px 8px;
  border-radius: var(--radius-sm);
  transition: background-color var(--motion-fast) var(--motion-ease);
}

.task-item:hover {
  background: var(--el-fill-color-light);
}

.task-item.is-new-task {
  background: var(--surface-selected);
  outline: 1px solid var(--el-color-primary-light-5);
}

.task-info {
  flex: 1;
  min-width: 0;
}

.task-name {
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

.task-progress {
  color: var(--el-color-warning);
  font-weight: 500;
}

.task-error {
  margin-top: 5px;
  display: -webkit-box;
  overflow: hidden;
  color: var(--status-danger-text);
  font-size: 12px;
  line-height: 1.4;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.task-size {
  color: var(--el-color-success);
}

.task-actions {
  display: flex;
  gap: 4px;
  margin-left: 8px;
  flex-shrink: 0;
}

</style>
