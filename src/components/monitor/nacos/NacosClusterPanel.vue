<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import * as echarts from 'echarts'
import { getNacosClusterStatus, type NacosClusterNode } from '@/api/management/monitor'
import { useEChartsResize } from '@/composables/useEChartsResize'
import { readEChartsTheme, useEChartsTheme } from '@/composables/useEChartsTheme'

const nodes = ref<NacosClusterNode[]>([])
const loading = shallowRef(false)
const errorMessage = shallowRef('')
const clusterChartRef = ref<HTMLDivElement>()
let clusterChart: echarts.ECharts | null = null
let clusterRequestSequence = 0
const { observe: observeChartResize, resize: resizeChart } = useEChartsResize(
  [clusterChartRef],
  () => [clusterChart],
)

async function loadClusterNodes() {
  const requestSequence = ++clusterRequestSequence
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await getNacosClusterStatus()
    if (requestSequence !== clusterRequestSequence) return
    nodes.value = Array.isArray(response.data) ? response.data : []
  } catch (error) {
    if (requestSequence === clusterRequestSequence) {
      nodes.value = []
      errorMessage.value = error instanceof Error && error.message ? error.message : 'Nacos 集群状态加载失败'
    }
  } finally {
    if (requestSequence === clusterRequestSequence) {
      loading.value = false
      renderChart()
    }
  }
}

function formatTime(timestamp?: number) {
  if (!timestamp) return '-'
  return new Date(timestamp).toLocaleString('zh-CN', { hour12: false })
}

function isUp(state: unknown) {
  return String(state || '').toUpperCase() === 'UP'
}

function renderChart() {
  if (!clusterChartRef.value) return
  if (!clusterChart) clusterChart = echarts.init(clusterChartRef.value)
  const theme = readEChartsTheme()
  const up = nodes.value.filter(node => isUp(node.state)).length
  const down = Math.max(0, nodes.value.length - up)
  const hasData = nodes.value.length > 0
  clusterChart.setOption({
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
    series: hasData ? [{
      name: '节点状态',
      type: 'pie',
      radius: ['38%', '60%'],
      center: ['50%', '42%'],
      data: [{ name: 'UP', value: up }, { name: '异常', value: down }],
      label: { show: false },
      labelLine: { show: false },
      emphasis: { label: { show: true, formatter: '{b}\n{d}%', fontWeight: 600, color: theme.text } },
      itemStyle: { borderRadius: 4, borderColor: theme.surface, borderWidth: 2 },
      color: [theme.success, theme.danger],
    }] : [],
    graphic: hasData ? undefined : {
      type: 'text',
      left: 'center',
      top: 'middle',
      style: { text: '暂无集群节点数据', fill: theme.empty, fontSize: 13 },
    },
  }, true)
  resizeChart()
}

useEChartsTheme(renderChart)

onMounted(() => {
  window.addEventListener('resize', resizeChart)
  observeChartResize()
  void loadClusterNodes()
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeChart)
  clusterChart?.dispose()
  clusterChart = null
})
</script>

<template>
  <section class="monitor-panel">
    <div class="panel-toolbar">
      <span class="result-count">共 {{ nodes.length }} 个节点</span>
      <el-tooltip content="刷新集群状态" placement="top">
        <el-button
          :icon="Refresh"
          circle
          aria-label="刷新集群状态"
          :loading="loading"
          @click="loadClusterNodes"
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

    <div ref="clusterChartRef" class="cluster-chart" aria-label="集群节点状态统计" />

    <el-table
      v-loading="loading"
      :data="nodes"
      row-key="address"
      stripe
      size="small"
      empty-text="暂无集群节点"
    >
      <el-table-column prop="address" label="节点地址" min-width="180" />
      <el-table-column prop="state" label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="isUp(row.state) ? 'success' : 'danger'" size="small">
            {{ row.state }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="版本" width="110" align="center">
        <template #default="{ row }">{{ row.extendInfo?.version || '-' }}</template>
      </el-table-column>
      <el-table-column label="最后刷新时间" min-width="180">
        <template #default="{ row }">{{ formatTime(row.extendInfo?.lastRefreshTime) }}</template>
      </el-table-column>
      <el-table-column label="升级就绪" width="110" align="center">
        <template #default="{ row }">
          <el-tag :type="row.extendInfo?.readyToUpgrade ? 'success' : 'info'" size="small" effect="plain">
            {{ row.extendInfo?.readyToUpgrade ? '是' : '否' }}
          </el-tag>
        </template>
      </el-table-column>
    </el-table>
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

.cluster-chart {
  width: 100%;
  height: 220px;
  margin-bottom: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}
</style>
