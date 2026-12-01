<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import { Refresh, View } from '@element-plus/icons-vue'
import {
  getServerServiceInstances,
  getServerServices,
  type ServerServiceInstance,
  type ServerServiceSummary,
} from '@/api/management/monitor'

const services = ref<ServerServiceSummary[]>([])
const loading = shallowRef(false)
const errorMessage = shallowRef('')
const available = shallowRef(true)
const pageNo = shallowRef(1)
const pageSize = shallowRef(20)
const total = shallowRef(0)

const instanceDialogVisible = shallowRef(false)
const instanceLoading = shallowRef(false)
const instanceErrorMessage = shallowRef('')
const selectedService = shallowRef<ServerServiceSummary>()
const instances = ref<ServerServiceInstance[]>([])
const instancePageNo = shallowRef(1)
const instancePageSize = shallowRef(20)
const instanceTotal = shallowRef(0)
let serviceRequestSequence = 0
let instanceRequestSequence = 0

async function loadServices() {
  const requestSequence = ++serviceRequestSequence
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await getServerServices({ pageNo: pageNo.value, pageSize: pageSize.value })
    if (requestSequence !== serviceRequestSequence) return
    const data = response.data
    available.value = data?.available !== false
    errorMessage.value = data?.available === false ? data.message || '微服务列表暂不可用' : ''
    services.value = Array.isArray(data?.services) ? data.services : []
    total.value = Number(data?.total) || 0
  } catch (error) {
    if (requestSequence !== serviceRequestSequence) return
    available.value = false
    services.value = []
    total.value = 0
    errorMessage.value = getErrorMessage(error, '微服务列表加载失败，请重试')
  } finally {
    if (requestSequence === serviceRequestSequence) loading.value = false
  }
}

async function loadInstances(service: ServerServiceSummary) {
  const requestSequence = ++instanceRequestSequence
  const currentPage = instancePageNo.value
  const currentPageSize = instancePageSize.value
  instanceLoading.value = true
  instanceErrorMessage.value = ''
  try {
    const response = await getServerServiceInstances(service.serviceName, service.groupName, {
      pageNo: currentPage,
      pageSize: currentPageSize,
    })
    if (
      requestSequence !== instanceRequestSequence
      || instancePageNo.value !== currentPage
      || instancePageSize.value !== currentPageSize
    ) return
    const data = response.data
    instanceErrorMessage.value = data?.available === false ? data.message || '服务实例暂不可用' : ''
    instanceTotal.value = Number(data?.total) || 0
    instances.value = Array.isArray(data?.instances) ? data.instances : []
  } catch (error) {
    if (requestSequence === instanceRequestSequence) {
      instanceErrorMessage.value = getErrorMessage(error, '服务实例加载失败，请重试')
      instanceTotal.value = 0
      instances.value = []
    }
  } finally {
    if (requestSequence === instanceRequestSequence) instanceLoading.value = false
  }
}

function viewInstances(service: ServerServiceSummary) {
  selectedService.value = service
  instances.value = []
  instancePageNo.value = 1
  instanceTotal.value = 0
  instanceErrorMessage.value = ''
  instanceDialogVisible.value = true
  void loadInstances(service)
}

function handleInstancePageChange(value: number) {
  instancePageNo.value = value
  if (selectedService.value) void loadInstances(selectedService.value)
}

function handleInstancePageSizeChange(value: number) {
  instancePageSize.value = value
  instancePageNo.value = 1
  if (selectedService.value) void loadInstances(selectedService.value)
}

function handlePageChange(value: number) {
  pageNo.value = value
  void loadServices()
}

function handlePageSizeChange(value: number) {
  pageSize.value = value
  pageNo.value = 1
  void loadServices()
}

function closeInstanceDialog() {
  ++instanceRequestSequence
  selectedService.value = undefined
  instances.value = []
  instanceTotal.value = 0
}

function serviceRowKey(service: ServerServiceSummary) {
  return `${service.groupName}@@${service.serviceName}`
}

function instanceRowKey(instance: ServerServiceInstance) {
  return instance.instanceId || `${instance.serviceName || selectedService.value?.serviceName || ''}@@${instance.ip}:${instance.port}@@${instance.clusterName || ''}`
}

function serviceStatusType(status: string) {
  return status === 'UP' ? 'success' : status === 'DEGRADED' ? 'warning' : status === 'EMPTY' ? 'info' : 'danger'
}

function serviceStatusLabel(status: string) {
  return { UP: '正常', DEGRADED: '部分异常', DOWN: '全部异常', EMPTY: '无实例' }[status] || status || '未知'
}

function instanceStatusType(instance: ServerServiceInstance) {
  return instance.healthy && instance.enabled ? 'success' : 'danger'
}

function actuatorStatusType(status: string) {
  return status === 'UP' ? 'success' : status === 'NOT_CONFIGURED' ? 'info' : 'warning'
}

function actuatorStatusLabel(status: string) {
  return { UP: '可访问', DOWN: '返回异常', UNREACHABLE: '不可达', NOT_CONFIGURED: '未配置' }[status] || status || '未知'
}

function formatMetadata(metadata: Record<string, string> | undefined) {
  if (!metadata || Object.keys(metadata).length === 0) return '-'
  return Object.entries(metadata).map(([key, value]) => `${key}=${value}`).join(', ')
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

onMounted(() => {
  void loadServices()
})
</script>

<template>
  <section class="microservice-panel" aria-labelledby="microservice-monitor-title">
    <div class="microservice-panel__header">
      <div>
        <h2 id="microservice-monitor-title">微服务运行状态</h2>
        <p>从 Nacos 服务注册中心汇总服务实例状态，实例详情按需加载。</p>
      </div>
      <el-tooltip content="刷新微服务状态" placement="top">
        <el-button
          :icon="Refresh"
          circle
          aria-label="刷新微服务状态"
          :loading="loading"
          @click="loadServices"
        />
      </el-tooltip>
    </div>

    <el-alert
      v-if="errorMessage"
      class="microservice-panel__alert"
      :title="errorMessage"
      :type="available ? 'warning' : 'info'"
      show-icon
      :closable="false"
    />

    <el-table
      v-loading="loading"
      :data="services"
      :row-key="serviceRowKey"
      stripe
      size="small"
      empty-text="暂无已注册微服务"
    >
      <el-table-column prop="serviceName" label="服务名称" min-width="190" show-overflow-tooltip />
      <el-table-column prop="groupName" label="分组" min-width="150" show-overflow-tooltip />
      <el-table-column label="状态" width="110" align="center">
        <template #default="{ row }">
          <el-tag :type="serviceStatusType(row.status)" size="small">{{ serviceStatusLabel(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="instanceCount" label="实例数" width="85" align="center" />
      <el-table-column label="健康实例" width="105" align="center">
        <template #default="{ row }">{{ row.healthyInstanceCount }} / {{ row.enabledInstanceCount }}</template>
      </el-table-column>
      <el-table-column prop="clusterCount" label="集群数" width="85" align="center" />
      <el-table-column label="操作" width="72" fixed="right" align="center">
        <template #default="{ row }">
          <el-tooltip content="查看实例详情" placement="top">
            <el-button type="primary" link :icon="View" aria-label="查看实例详情" @click="viewInstances(row)" />
          </el-tooltip>
        </template>
      </el-table-column>
    </el-table>

    <AppPagination
      v-if="total > 0"
      class="microservice-panel__pagination"
      background
      layout="total, sizes, prev, pager, next"
      :total="total"
      :current-page="pageNo"
      :page-size="pageSize"
      :page-sizes="[20, 50, 100, 200]"
      @current-change="handlePageChange"
      @size-change="handlePageSizeChange"
    />

    <el-dialog
      v-model="instanceDialogVisible"
      :title="selectedService ? `${selectedService.serviceName} 实例详情` : '实例详情'"
      width="min(980px, 94vw)"
      destroy-on-close
      @closed="closeInstanceDialog"
    >
      <div v-loading="instanceLoading" class="microservice-panel__instance-content">
        <el-alert
          v-if="instanceErrorMessage"
          class="microservice-panel__alert"
          :title="instanceErrorMessage"
          type="warning"
          show-icon
          :closable="false"
        />
        <el-table :data="instances" :row-key="instanceRowKey" stripe size="small" empty-text="暂无服务实例">
          <el-table-column prop="ip" label="IP" min-width="130" />
          <el-table-column prop="port" label="端口" width="78" align="center" />
          <el-table-column label="注册状态" width="95" align="center">
            <template #default="{ row }">
              <el-tag :type="instanceStatusType(row)" size="small">{{ row.healthy && row.enabled ? '健康' : '异常' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="Actuator" width="110" align="center">
            <template #default="{ row }">
              <el-tooltip :content="row.actuator?.message || '未返回状态信息'" placement="top">
                <el-tag :type="actuatorStatusType(row.actuator?.status)" size="small">
                  {{ actuatorStatusLabel(row.actuator?.status) }}
                </el-tag>
              </el-tooltip>
            </template>
          </el-table-column>
          <el-table-column prop="weight" label="权重" width="78" align="center" />
          <el-table-column prop="clusterName" label="集群" width="110" show-overflow-tooltip />
          <el-table-column label="元数据" min-width="240" show-overflow-tooltip>
            <template #default="{ row }">{{ formatMetadata(row.metadata) }}</template>
          </el-table-column>
        </el-table>
        <AppPagination
          v-if="instanceTotal > 0"
          class="microservice-panel__pagination"
          background
          layout="total, sizes, prev, pager, next"
          :total="instanceTotal"
          :current-page="instancePageNo"
          :page-size="instancePageSize"
          :page-sizes="[20, 50, 100, 200]"
          @current-change="handleInstancePageChange"
          @size-change="handleInstancePageSizeChange"
        />
      </div>
    </el-dialog>
  </section>
</template>

<style scoped>
.microservice-panel {
  margin-top: 20px;
}

.microservice-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.microservice-panel__header h2 {
  margin: 0;
  color: var(--text-primary);
  font-size: 16px;
  letter-spacing: 0;
}

.microservice-panel__header p {
  margin: 5px 0 0;
  color: var(--text-secondary);
  font-size: 13px;
}

.microservice-panel__alert {
  margin-bottom: 12px;
}

.microservice-panel__pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.microservice-panel__instance-content {
  min-height: 160px;
}

@media (max-width: 640px) {
  .microservice-panel__header {
    align-items: flex-start;
  }

  .microservice-panel__header p {
    max-width: 260px;
  }

  .microservice-panel__pagination {
    justify-content: flex-start;
    overflow-x: auto;
  }
}
</style>
