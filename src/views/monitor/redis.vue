<template>
  <div class="monitor-page">
    <el-alert v-if="loadError" :title="loadError" type="error" :closable="false" show-icon style="margin-bottom: 16px" />
    <el-row v-loading="loading" :gutter="16">
      <el-col :xs="24" :md="12">
        <el-card shadow="never" class="info-card">
          <template #header>
            <div class="card-header">
              <span class="card-title">Redis 信息</span>
              <el-button type="primary" link @click="loadData"><el-icon><Refresh /></el-icon>刷新</el-button>
            </div>
          </template>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="Redis 版本">{{ info.redis_version }}</el-descriptions-item>
            <el-descriptions-item label="运行模式">{{ info.redis_mode }}</el-descriptions-item>
            <el-descriptions-item label="端口">{{ info.tcp_port }}</el-descriptions-item>
            <el-descriptions-item label="已连接客户端">{{ info.connected_clients }}</el-descriptions-item>
            <el-descriptions-item label="运行时长">{{ formatUptime(info.uptime_in_seconds) }}</el-descriptions-item>
            <el-descriptions-item label="已用内存">{{ info.used_memory_human }}</el-descriptions-item>
            <el-descriptions-item label="最大内存">{{ info.maxmemory_human || '未限制' }}</el-descriptions-item>
            <el-descriptions-item label="CPU 使用">{{ info.used_cpu_sys }}</el-descriptions-item>
            <el-descriptions-item label="AOF 状态">
              <el-tag :type="aofEnabled ? 'success' : 'info'" size="small">
                {{ aofEnabled ? '已开启' : '未开启' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="RDB 状态">
              <el-tag :type="rdbHealthy ? 'success' : 'danger'" size="small">
                {{ rdbHealthy ? '正常' : '异常' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="Key 数量">{{ dbSize }}</el-descriptions-item>
            <el-descriptions-item label="命中率">
              <span>{{ hitRate }}%</span>
              <el-progress :percentage="hitRate" :stroke-width="10" :show-text="false" style="margin-top: 4px" />
            </el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-col>
      <el-col :xs="24" :md="12">
        <el-card shadow="never" class="info-card">
          <template #header><span class="card-title">内存使用</span></template>
          <div ref="memoryChartRef" class="chart-container"></div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" style="margin-top: 16px">
      <el-col :span="24">
        <el-card shadow="never">
          <template #header><span class="card-title">命令统计</span></template>
          <div ref="commandChartRef" class="chart-container-lg"></div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { getRedisInfo } from '@/api/management/monitor'
import * as echarts from 'echarts'
import { useEChartsResize } from '@/composables/useEChartsResize'
import { readEChartsTheme, useEChartsTheme } from '@/composables/useEChartsTheme'

const info = reactive<any>({})
const dbSize = ref(0)
const commandStats = ref<any[]>([])
const loading = ref(false)
const loadError = ref('')

const memoryChartRef = ref<HTMLElement>()
const commandChartRef = ref<HTMLElement>()
let memoryChart: echarts.ECharts | null = null
let commandChart: echarts.ECharts | null = null
const { observe: observeChartResize, resize: resizeCharts } = useEChartsResize(
  [memoryChartRef, commandChartRef],
  () => [memoryChart, commandChart],
)

const hitRate = computed(() => {
  const hits = parseInt(info.keyspace_hits || '0')
  const misses = parseInt(info.keyspace_misses || '0')
  const total = hits + misses
  return total > 0 ? Math.round(hits * 100 / total) : 0
})

const aofEnabled = computed(() => {
  const value = info.aof_enabled
  return value === true || value === 1 || String(value).trim().toLowerCase() === 'true' || String(value).trim() === '1'
})

const rdbHealthy = computed(() => {
  const value = info.rdb_last_bgsave_status
  return value === true || String(value).trim().toLowerCase() === 'ok' || String(value).trim().toLowerCase() === 'success'
})

function formatUptime(seconds: string) {
  const s = parseInt(seconds || '0')
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const parts = []
  if (d > 0) parts.push(d + '天')
  if (h > 0) parts.push(h + '小时')
  if (m > 0) parts.push(m + '分')
  return parts.join('') || s + '秒'
}

function renderMemoryChart() {
  if (!memoryChartRef.value) return
  if (!memoryChart) memoryChart = echarts.init(memoryChartRef.value)
  const theme = readEChartsTheme()

  const used = String(info.used_memory_human || '0B')
  const max = String(info.maxmemory_human || '')
  const usedBytes = Number(info.used_memory) || 0
  const maxBytes = Number(info.maxmemory) || 0

  if (maxBytes <= 0) {
    memoryChart.setOption({
      textStyle: { color: theme.text },
      title: { text: '未设置内存上限', subtext: `当前使用 ${used}`, left: 'center', top: 'center', textStyle: { fontSize: 18, color: theme.text }, subtextStyle: { fontSize: 14, color: theme.muted } },
      series: [],
    }, { notMerge: true })
    return
  }

  const percent = Math.min(100, Math.round(usedBytes * 100 / maxBytes))

  memoryChart.setOption({
    textStyle: { color: theme.text },
    series: [{
      type: 'gauge',
      startAngle: 200,
      endAngle: -20,
      min: 0,
      max: 100,
      progress: {
        show: true,
        width: 18,
        itemStyle: { color: percent > 80 ? theme.danger : percent > 60 ? theme.warning : theme.success },
      },
      axisLine: { lineStyle: { width: 18, color: [[1, theme.grid]] } },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: { show: false },
      pointer: { show: false },
      title: { show: true, offsetCenter: [0, '60%'], fontSize: 14, color: theme.muted },
      detail: {
        valueAnimation: true,
        fontSize: 28,
        offsetCenter: [0, '20%'],
        formatter: '{value}%',
        color: theme.text,
      },
      data: [{ value: percent, name: `${used} / ${max || '-'}` }],
    }],
  })
}

function renderCommandChart() {
  if (!commandChartRef.value) return
  if (!commandChart) commandChart = echarts.init(commandChartRef.value)
  const theme = readEChartsTheme()

  const data = commandStats.value.map((item: any) => ({
    name: item.command,
    value: parseInt(item.calls) || 0,
  })).sort((a: any, b: any) => b.value - a.value).slice(0, 10)
  const hasData = data.some(item => item.value > 0)

  commandChart.setOption({
    color: theme.series,
    textStyle: { color: theme.text },
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)', backgroundColor: theme.surface, borderColor: theme.border, textStyle: { color: theme.text } },
    legend: {
      type: 'scroll',
      orient: 'horizontal',
      left: 'center',
      right: 8,
      bottom: 4,
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { color: theme.axis },
    },
    series: hasData ? [{
      type: 'pie',
      radius: ['34%', '60%'],
      center: ['50%', '42%'],
      roseType: 'area',
      itemStyle: { borderRadius: 6 },
      label: { show: false },
      labelLine: { show: false },
      emphasis: { label: { show: true, formatter: '{b}\n{d}%', fontWeight: 600, color: theme.text } },
      data,
    }] : [],
    graphic: hasData ? undefined : {
      type: 'text',
      left: 'center',
      top: 'middle',
      style: { text: '暂无命令统计数据', fill: theme.empty, fontSize: 14 },
    },
  })
}

function renderCharts() {
  renderMemoryChart()
  renderCommandChart()
  resizeCharts()
}

useEChartsTheme(renderCharts)

async function loadData() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await getRedisInfo()
    const data = res.data || {}
    Object.keys(info).forEach(key => delete info[key])
    Object.assign(info, data.info || {})
    dbSize.value = Number(data.dbSize) || 0
    commandStats.value = Array.isArray(data.commandStats) ? data.commandStats : []
    await nextTick()
    renderCharts()
  } catch {
    loadError.value = 'Redis 监控数据加载失败，请检查服务连接和访问权限'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  window.addEventListener('resize', resizeCharts)
  observeChartResize()
  void loadData()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeCharts)
  memoryChart?.dispose()
  commandChart?.dispose()
})
</script>

<style scoped>
.monitor-page {
  padding: 0;
}
.info-card {
  height: 100%;
}
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}
.chart-container {
  height: 280px;
}
.chart-container-lg {
  height: 350px;
}
</style>
