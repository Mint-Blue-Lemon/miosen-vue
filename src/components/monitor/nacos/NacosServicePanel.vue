<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { Refresh, View } from '@element-plus/icons-vue'
import * as echarts from 'echarts'
import {
  getNacosServiceDetail,
  getNacosServiceInstances,
  getNacosServices,
  type NacosInstance,
  type NacosService,
  type NacosServiceDetail,
} from '@/api/management/monitor'
import { useEChartsResize } from '@/composables/useEChartsResize'
import { useMediaQuery } from '@/composables/useMediaQuery'
import { readEChartsTheme, useEChartsTheme } from '@/composables/useEChartsTheme'

const compact = useMediaQuery('(max-width: 640px)')
const services = ref<NacosService[]>([])
const loading = shallowRef(false)
const errorMessage = shallowRef('')
const pageNo = shallowRef(1)
const pageSize = shallowRef(20)
const total = shallowRef(0)
const serviceHealthChartRef = ref<HTMLDivElement>()
const serviceInstanceChartRef = ref<HTMLDivElement>()
let serviceHealthChart: echarts.ECharts | null = null
let serviceInstanceChart: echarts.ECharts | null = null
let serviceListRequestSequence = 0
let serviceDetailRequestSequence = 0
const { observe: observeChartResize, resize: resizeCharts } = useEChartsResize(
  [serviceHealthChartRef, serviceInstanceChartRef],
  () => [serviceHealthChart, serviceInstanceChart],
)

const instanceDialogVisible = shallowRef(false)
const instanceLoading = shallowRef(false)
const instanceErrorMessage = shallowRef('')
const selectedService = shallowRef<NacosService | null>(null)
const serviceDetail = shallowRef<NacosServiceDetail | null>(null)
const instances = ref<NacosInstance[]>([])

async function loadServices() {
  const requestSequence = ++serviceListRequestSequence
  const currentPage = pageNo.value
  const currentPageSize = pageSize.value
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await getNacosServices({ pageNo: currentPage, pageSize: currentPageSize })
    if (requestSequence !== serviceListRequestSequence || pageNo.value !== currentPage || pageSize.value !== currentPageSize) return
    const page = response.data
    services.value = Array.isArray(page?.pageItems) ? page.pageItems : []
    total.value = Number(page?.totalCount) || 0
  } catch (error) {
    if (requestSequence === serviceListRequestSequence) {
      services.value = []
      total.value = 0
      errorMessage.value = getErrorMessage(error, 'Nacos 服务列表加载失败')
    }
  } finally {
    if (requestSequence === serviceListRequestSequence) {
      loading.value = false
      renderCharts()
    }
  }
}

async function viewInstances(service: NacosService) {
  const requestSequence = ++serviceDetailRequestSequence
  selectedService.value = service
  serviceDetail.value = null
  instances.value = []
  instanceErrorMessage.value = ''
  instanceDialogVisible.value = true
  instanceLoading.value = true
  try {
    const [detailResponse, instanceResponse] = await Promise.all([
      getNacosServiceDetail(service.name, service.groupName),
      getNacosServiceInstances(service.name, service.groupName),
    ])
    if (requestSequence !== serviceDetailRequestSequence) return
    serviceDetail.value = detailResponse.data
    instances.value = Array.isArray(instanceResponse.data?.pageItems) ? instanceResponse.data.pageItems : []
  } catch (error) {
    if (requestSequence === serviceDetailRequestSequence) {
      instanceErrorMessage.value = getErrorMessage(error, 'Nacos 服务详情加载失败')
    }
  } finally {
    if (requestSequence === serviceDetailRequestSequence) instanceLoading.value = false
  }
}

function emptyGraphic(message: string) {
  return {
    type: 'text',
    left: 'center',
    top: 'middle',
    style: { text: message, fill: readEChartsTheme().empty, fontSize: 13 },
  }
}

function formatServiceAxisLabel(value: string) {
  return value.length > 14 ? `${value.slice(0, 13)}...` : value
}

function renderCharts() {
  if (!serviceHealthChartRef.value || !serviceInstanceChartRef.value) return
  if (!serviceHealthChart) serviceHealthChart = echarts.init(serviceHealthChartRef.value)
  if (!serviceInstanceChart) serviceInstanceChart = echarts.init(serviceInstanceChartRef.value)
  const theme = readEChartsTheme()

  const healthy = services.value.reduce((sum, service) => sum + Math.max(0, Number(service.healthyInstanceCount) || 0), 0)
  const totalInstances = services.value.reduce((sum, service) => sum + Math.max(0, Number(service.ipCount) || 0), 0)
  const unhealthy = Math.max(0, totalInstances - healthy)
  const hasHealthData = totalInstances > 0
  serviceHealthChart.setOption({
    textStyle: { color: theme.text },
    tooltip: { trigger: 'item', backgroundColor: theme.surface, borderColor: theme.border, textStyle: { color: theme.text } },
    legend: {
      type: 'scroll',
      orient: 'horizontal',
      left: 'center',
      right: 8,
      bottom: 4,
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { color: theme.axis },
      pageTextStyle: { color: theme.axis },
    },
    series: hasHealthData ? [{
      name: '实例健康状态',
      type: 'pie',
      radius: ['38%', '60%'],
      center: ['50%', '42%'],
      data: [{ name: '健康', value: healthy }, { name: '异常', value: unhealthy }],
      label: { show: false },
      labelLine: { show: false },
      emphasis: { label: { show: true, formatter: '{b}\n{d}%', fontWeight: 600, color: theme.text } },
      itemStyle: { borderRadius: 4, borderColor: theme.surface, borderWidth: 2 },
      color: [theme.success, theme.danger],
    }] : [],
    graphic: hasHealthData ? undefined : emptyGraphic('暂无实例健康数据'),
  }, true)

  const serviceData = services.value
    .map(service => ({ name: service.name, value: Math.max(0, Number(service.ipCount) || 0) }))
    .sort((left, right) => right.value - left.value)
    .slice(0, 10)
  const hasServiceData = serviceData.some(item => item.value > 0)
  serviceInstanceChart.setOption({
    textStyle: { color: theme.text },
    tooltip: { trigger: 'axis', backgroundColor: theme.surface, borderColor: theme.border, textStyle: { color: theme.text } },
    grid: { left: 12, right: 16, top: 16, bottom: serviceData.length > 5 ? 64 : 38, containLabel: true },
    xAxis: {
      type: 'category',
      data: serviceData.map(item => item.name),
      axisLabel: {
        interval: 0,
        rotate: serviceData.length > 5 ? 32 : 0,
        hideOverlap: true,
        formatter: formatServiceAxisLabel,
        color: theme.axis,
      },
      axisLine: { lineStyle: { color: theme.grid } },
    },
    yAxis: { type: 'value', minInterval: 1, axisLabel: { color: theme.axis }, splitLine: { lineStyle: { color: theme.grid } } },
    series: hasServiceData ? [{
      name: '实例数',
      type: 'bar',
      data: serviceData.map(item => item.value),
      itemStyle: { color: theme.series[0], borderRadius: [4, 4, 0, 0] },
    }] : [],
    graphic: hasServiceData ? undefined : emptyGraphic('暂无实例排行数据'),
  }, true)
  resizeCharts()
}

function clearInstanceDialog() {
  ++serviceDetailRequestSequence
  selectedService.value = null
  serviceDetail.value = null
  instances.value = []
}

function handlePageChange(value: number) {
  pageNo.value = value
  loadServices()
}

function handlePageSizeChange(value: number) {
  pageSize.value = value
  pageNo.value = 1
  loadServices()
}

function serviceRowKey(service: NacosService) {
  return `${service.groupName}@@${service.name}`
}

function formatMetadata(metadata: Record<string, unknown> | undefined) {
  if (!metadata || Object.keys(metadata).length === 0) return '-'
  return Object.entries(metadata).map(([key, value]) => `${key}=${String(value)}`).join(', ')
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

useEChartsTheme(renderCharts)

onMounted(() => {
  window.addEventListener('resize', resizeCharts)
  observeChartResize()
  void loadServices()
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeCharts)
  serviceHealthChart?.dispose()
  serviceInstanceChart?.dispose()
  serviceHealthChart = null
  serviceInstanceChart = null
})
</script>

<template>
  <section class="monitor-panel">
    <div class="panel-toolbar">
      <span class="result-count">共 {{ total }} 个服务</span>
      <el-tooltip content="刷新服务列表" placement="top">
        <el-button
          :icon="Refresh"
          circle
          aria-label="刷新服务列表"
          :loading="loading"
          @click="loadServices"
        />
      </el-tooltip>
    </div>

    <el-alert
      v-if="errorMessage"
      class="panel-alert"
      :title="errorMessage"
      type="error"
      show-icon
      :closable="false"
    />

    <div class="service-analytics" aria-label="服务实例统计">
      <div ref="serviceHealthChartRef" class="service-chart" />
      <div ref="serviceInstanceChartRef" class="service-chart service-chart--wide" />
    </div>

    <el-table
      v-loading="loading"
      :data="services"
      :row-key="serviceRowKey"
      stripe
      size="small"
      empty-text="暂无注册服务"
    >
      <el-table-column prop="name" label="服务名称" min-width="180" show-overflow-tooltip />
      <el-table-column prop="groupName" label="分组" min-width="150" show-overflow-tooltip />
      <el-table-column prop="clusterCount" label="集群数" width="90" align="center" />
      <el-table-column prop="ipCount" label="实例数" width="90" align="center" />
      <el-table-column label="健康实例" width="100" align="center">
        <template #default="{ row }">
          <el-tag
            :type="row.healthyInstanceCount === row.ipCount && row.ipCount > 0 ? 'success' : 'danger'"
            size="small"
          >
            {{ row.healthyInstanceCount }} / {{ row.ipCount }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="72" align="center" fixed="right">
        <template #default="{ row }">
          <el-tooltip content="查看服务详情" placement="top">
            <el-button
              type="primary"
              link
              :icon="View"
              aria-label="查看服务详情"
              @click="viewInstances(row)"
            />
          </el-tooltip>
        </template>
      </el-table-column>
    </el-table>

    <AppPagination
      v-if="total > 0"
      class="panel-pagination"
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
      :title="selectedService ? `${selectedService.name} 服务详情` : '服务详情'"
      width="min(880px, 92vw)"
      destroy-on-close
      @closed="clearInstanceDialog"
    >
      <div v-loading="instanceLoading" class="instance-content">
        <el-alert
          v-if="instanceErrorMessage"
          class="panel-alert"
          :title="instanceErrorMessage"
          type="error"
          show-icon
          :closable="false"
        />

        <el-descriptions v-if="serviceDetail" :column="compact ? 1 : 3" border size="small" class="service-summary">
          <el-descriptions-item label="命名空间">
            {{ serviceDetail.namespaceId || 'public' }}
          </el-descriptions-item>
          <el-descriptions-item label="分组">{{ serviceDetail.groupName }}</el-descriptions-item>
          <el-descriptions-item label="临时服务">
            {{ serviceDetail.ephemeral ? '是' : '否' }}
          </el-descriptions-item>
          <el-descriptions-item label="保护阈值">
            {{ serviceDetail.protectThreshold }}
          </el-descriptions-item>
          <el-descriptions-item label="元数据" :span="2">
            {{ formatMetadata(serviceDetail.metadata) }}
          </el-descriptions-item>
        </el-descriptions>

        <el-table :data="instances" stripe size="small" empty-text="暂无服务实例">
          <el-table-column prop="ip" label="IP" min-width="130" />
          <el-table-column prop="port" label="端口" width="80" align="center" />
          <el-table-column label="状态" width="90" align="center">
            <template #default="{ row }">
              <el-tag :type="row.healthy && row.enabled ? 'success' : 'danger'" size="small">
                {{ row.healthy && row.enabled ? '健康' : '异常' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="weight" label="权重" width="80" align="center" />
          <el-table-column prop="clusterName" label="集群" width="110" />
          <el-table-column label="类型" width="90" align="center">
            <template #default="{ row }">{{ row.ephemeral ? '临时' : '持久' }}</template>
          </el-table-column>
          <el-table-column label="元数据" min-width="220" show-overflow-tooltip>
            <template #default="{ row }">{{ formatMetadata(row.metadata) }}</template>
          </el-table-column>
        </el-table>
      </div>
    </el-dialog>
  </section>
</template>

<style scoped>
.monitor-panel {
  min-width: 0;
}

.panel-toolbar {
  display: flex;
  min-height: 40px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.result-count {
  color: var(--text-secondary);
  font-size: 13px;
}

.panel-alert {
  margin-bottom: 12px;
}

.service-analytics {
  display: grid;
  grid-template-columns: minmax(240px, 0.8fr) minmax(360px, 1.2fr);
  gap: 12px;
  margin-bottom: 16px;
}

.service-chart {
  width: 100%;
  height: 220px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.panel-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.instance-content {
  min-height: 180px;
}

.service-summary {
  margin-bottom: 16px;
}

@media (max-width: 760px) {
  .service-analytics {
    grid-template-columns: 1fr;
  }
}
</style>
