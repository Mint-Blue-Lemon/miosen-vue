<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import * as echarts from 'echarts'
import { getNacosConfigs, type NacosConfig } from '@/api/management/monitor'
import { useEChartsResize } from '@/composables/useEChartsResize'
import { readEChartsTheme, useEChartsTheme } from '@/composables/useEChartsTheme'

const configs = ref<NacosConfig[]>([])
const loading = shallowRef(false)
const errorMessage = shallowRef('')
const pageNo = shallowRef(1)
const pageSize = shallowRef(20)
const total = shallowRef(0)
const configChartRef = ref<HTMLDivElement>()
let configChart: echarts.ECharts | null = null
let configRequestSequence = 0
const { observe: observeChartResize, resize: resizeChart } = useEChartsResize(
  [configChartRef],
  () => [configChart],
)

async function loadConfigs() {
  const requestSequence = ++configRequestSequence
  const currentPage = pageNo.value
  const currentPageSize = pageSize.value
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await getNacosConfigs({ pageNo: currentPage, pageSize: currentPageSize })
    if (requestSequence !== configRequestSequence || pageNo.value !== currentPage || pageSize.value !== currentPageSize) return
    const page = response.data
    configs.value = Array.isArray(page?.pageItems) ? page.pageItems : []
    total.value = Number(page?.totalCount) || 0
  } catch (error) {
    if (requestSequence === configRequestSequence) {
      configs.value = []
      total.value = 0
      errorMessage.value = error instanceof Error && error.message ? error.message : 'Nacos 配置列表加载失败'
    }
  } finally {
    if (requestSequence === configRequestSequence) {
      loading.value = false
      renderChart()
    }
  }
}

function handlePageChange(value: number) {
  pageNo.value = value
  loadConfigs()
}

function handlePageSizeChange(value: number) {
  pageSize.value = value
  pageNo.value = 1
  loadConfigs()
}

function renderChart() {
  if (!configChartRef.value) return
  if (!configChart) configChart = echarts.init(configChartRef.value)
  const theme = readEChartsTheme()
  const typeCounts = new Map<string, number>()
  for (const config of configs.value) {
    const type = config.type || 'text'
    typeCounts.set(type, (typeCounts.get(type) || 0) + 1)
  }
  const data = Array.from(typeCounts, ([name, value]) => ({ name, value }))
  configChart.setOption({
    textStyle: { color: theme.text },
    color: theme.series,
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
    series: data.length ? [{
      name: '配置格式',
      type: 'pie',
      radius: ['38%', '60%'],
      center: ['50%', '42%'],
      data,
      label: { show: false },
      labelLine: { show: false },
      emphasis: { label: { show: true, formatter: '{b}\n{d}%', fontWeight: 600, color: theme.text } },
      itemStyle: { borderRadius: 4, borderColor: theme.surface, borderWidth: 2 },
    }] : [],
    graphic: data.length ? undefined : {
      type: 'text',
      left: 'center',
      top: 'middle',
      style: { text: '暂无配置格式数据', fill: theme.empty, fontSize: 13 },
    },
  }, true)
  resizeChart()
}

useEChartsTheme(renderChart)

onMounted(() => {
  window.addEventListener('resize', resizeChart)
  observeChartResize()
  void loadConfigs()
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeChart)
  configChart?.dispose()
  configChart = null
})
</script>

<template>
  <section class="monitor-panel">
    <div class="panel-toolbar">
      <span class="result-count">共 {{ total }} 条配置</span>
      <el-tooltip content="刷新配置列表" placement="top">
        <el-button
          :icon="Refresh"
          circle
          aria-label="刷新配置列表"
          :loading="loading"
          @click="loadConfigs"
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

    <div ref="configChartRef" class="config-chart" aria-label="配置格式统计" />

    <el-table
      v-loading="loading"
      :data="configs"
      row-key="id"
      stripe
      size="small"
      empty-text="暂无配置"
    >
      <el-table-column prop="dataId" label="Data ID" min-width="220" show-overflow-tooltip />
      <el-table-column prop="groupName" label="分组" min-width="180" show-overflow-tooltip />
      <el-table-column label="命名空间" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.namespaceId || 'public' }}</template>
      </el-table-column>
      <el-table-column prop="appName" label="应用" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.appName || '-' }}</template>
      </el-table-column>
      <el-table-column label="格式" width="90" align="center">
        <template #default="{ row }">
          <el-tag size="small" effect="plain">{{ row.type || 'text' }}</el-tag>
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

.config-chart {
  width: 100%;
  height: 220px;
  margin-bottom: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.panel-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
