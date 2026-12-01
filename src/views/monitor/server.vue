<script setup lang="ts">
import { computed, onMounted, reactive, shallowRef } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import MicroserviceMonitorPanel from '@/components/monitor/server/MicroserviceMonitorPanel.vue'
import { getServerInfo, type ServerInfo } from '@/api/management/monitor'

const loading = shallowRef(false)
const errorMessage = shallowRef('')
const jvm = reactive<ServerInfo['jvm']>({ inputArguments: [] })
const memory = reactive<ServerInfo['memory']>({})
const thread = reactive<ServerInfo['thread']>({})
const system = reactive<ServerInfo['system']>({})
const os = reactive<ServerInfo['os']>({})

const cpuPercent = computed(() => {
  const value = os.systemCpuLoad
  return value == null || value < 0 ? 0 : Math.round(value * 100)
})

const physicalMemoryUsed = computed(() => {
  const total = os.totalPhysicalMemory || 0
  const free = os.freePhysicalMemory || 0
  return Math.max(0, total - free)
})

function getMemColor(percent = 0) {
  if (percent > 80) return '#f56c6c'
  if (percent > 60) return '#e6a23c'
  return '#409eff'
}

function formatBytes(bytes?: number) {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / 1024 ** unitIndex).toFixed(2)} ${units[unitIndex]}`
}

function formatTime(timestamp?: number) {
  return timestamp ? new Date(timestamp).toLocaleString('zh-CN') : '-'
}

function formatDuration(milliseconds?: number) {
  if (!milliseconds) return '-'
  const seconds = Math.floor(milliseconds / 1000)
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainingSeconds = seconds % 60
  const parts = []
  if (days > 0) parts.push(`${days}天`)
  if (hours > 0) parts.push(`${hours}小时`)
  if (minutes > 0) parts.push(`${minutes}分`)
  parts.push(`${remainingSeconds}秒`)
  return parts.join('')
}

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await getServerInfo()
    const data = response.data
    Object.assign(jvm, data?.jvm || {})
    Object.assign(memory, data?.memory || {})
    Object.assign(thread, data?.thread || {})
    Object.assign(system, data?.system || {})
    Object.assign(os, data?.os || {})
  } catch (error) {
    errorMessage.value = error instanceof Error && error.message ? error.message : '服务器信息加载失败，请重试'
    ElMessage.error(errorMessage.value)
  } finally {
    loading.value = false
  }
}

onMounted(() => void load())
</script>

<template>
  <main v-loading="loading" class="monitor-page">
    <header class="monitor-page__header">
      <div>
        <h1>服务器监控</h1>
        <p>当前 system 实例与 Nacos 注册微服务的运行状态。</p>
      </div>
      <el-tooltip content="刷新当前实例" placement="top">
        <el-button circle :icon="Refresh" aria-label="刷新当前实例" :loading="loading" @click="load" />
      </el-tooltip>
    </header>

    <el-alert
      v-if="errorMessage"
      class="monitor-page__alert"
      :title="errorMessage"
      type="warning"
      show-icon
      :closable="false"
    />

    <el-row :gutter="16" class="monitor-page__row">
      <el-col :xs="24" :md="12">
        <el-card shadow="never" class="info-card">
          <template #header><span class="card-title">JVM 信息</span></template>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="JVM 名称">{{ jvm.name || '-' }}</el-descriptions-item>
            <el-descriptions-item label="JVM 版本">{{ jvm.version || '-' }}</el-descriptions-item>
            <el-descriptions-item label="启动时间">{{ formatTime(jvm.startTime) }}</el-descriptions-item>
            <el-descriptions-item label="运行时长">{{ formatDuration(jvm.uptime) }}</el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-col>
      <el-col :xs="24" :md="12">
        <el-card shadow="never" class="info-card">
          <template #header><span class="card-title">服务器信息</span></template>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="操作系统">{{ os.name || '-' }} {{ os.arch || '' }}</el-descriptions-item>
            <el-descriptions-item label="系统版本">{{ os.version || '-' }}</el-descriptions-item>
            <el-descriptions-item label="CPU 核数">{{ system.availableProcessors ?? '-' }}</el-descriptions-item>
            <el-descriptions-item label="CPU 使用率">
              <el-progress :percentage="cpuPercent" :color="cpuPercent > 80 ? '#f56c6c' : '#409eff'" :stroke-width="16" :text-inside="true" />
            </el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="monitor-page__row">
      <el-col :xs="24" :md="12">
        <el-card shadow="never" class="info-card">
          <template #header><span class="card-title">内存信息</span></template>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="堆内存已用">{{ formatBytes(memory.heapUsed) }}</el-descriptions-item>
            <el-descriptions-item label="堆内存最大">{{ formatBytes(memory.heapMax) }}</el-descriptions-item>
            <el-descriptions-item label="堆内存使用率">
              <el-progress :percentage="memory.heapUsedPercent || 0" :color="getMemColor(memory.heapUsedPercent)" :stroke-width="16" :text-inside="true" />
            </el-descriptions-item>
            <el-descriptions-item label="非堆内存已用">{{ formatBytes(memory.nonHeapUsed) }}</el-descriptions-item>
            <el-descriptions-item label="物理内存已用">{{ formatBytes(physicalMemoryUsed) }}</el-descriptions-item>
            <el-descriptions-item label="物理内存总量">{{ formatBytes(os.totalPhysicalMemory) }}</el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-col>
      <el-col :xs="24" :md="12">
        <el-card shadow="never" class="info-card">
          <template #header><span class="card-title">线程信息</span></template>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="线程总数">{{ thread.count ?? '-' }}</el-descriptions-item>
            <el-descriptions-item label="守护线程数">{{ thread.daemonCount ?? '-' }}</el-descriptions-item>
            <el-descriptions-item label="峰值线程数">{{ thread.peakCount ?? '-' }}</el-descriptions-item>
            <el-descriptions-item label="累计启动线程">{{ thread.totalStarted ?? '-' }}</el-descriptions-item>
          </el-descriptions>

          <div class="jvm-args-section">
            <span class="card-title">JVM 参数</span>
            <div class="jvm-args">
              <el-tag v-for="(argument, index) in jvm.inputArguments || []" :key="index" size="small" effect="plain" class="jvm-arg-tag">
                {{ argument }}
              </el-tag>
              <span v-if="!(jvm.inputArguments || []).length" class="empty-text">暂无参数</span>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <MicroserviceMonitorPanel />
  </main>
</template>

<style scoped>
.monitor-page {
  padding: 0;
}

.monitor-page__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.monitor-page__header h1 {
  margin: 0;
  color: var(--text-primary);
  font-size: 22px;
  letter-spacing: 0;
}

.monitor-page__header p {
  margin: 6px 0 0;
  color: var(--text-secondary);
  font-size: 13px;
}

.monitor-page__alert {
  margin-bottom: 16px;
}

.monitor-page__row {
  margin-bottom: 16px;
}

.info-card {
  height: 100%;
}

.card-title {
  color: var(--text-primary);
  font-size: 15px;
  font-weight: 600;
}

.jvm-args-section {
  margin-top: 16px;
}

.jvm-args {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
  max-height: 120px;
  overflow-y: auto;
}

.jvm-arg-tag {
  max-width: 100%;
  height: auto !important;
  white-space: normal;
  word-break: break-all;
}

.empty-text {
  color: var(--text-secondary);
  font-size: 13px;
}

@media (max-width: 640px) {
  .monitor-page__header {
    align-items: flex-start;
  }

  .monitor-page__header p {
    max-width: 260px;
  }
}
</style>
