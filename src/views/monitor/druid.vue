<script setup lang="ts">
import { runOnEnter } from '@/utils/keyboard'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getDruidMonitor, resetDruidStats, type DruidDataSource, type DruidSqlStat } from '@/api/management/monitor'

const loading = shallowRef(false)
const errorMessage = shallowRef('')
const dataSources = ref<DruidDataSource[]>([])
const sqlList = ref<DruidSqlStat[]>([])
const sqlTotal = ref(0)
const generatedAt = shallowRef('')
const keyword = shallowRef('')
const sortKey = shallowRef('executeCount')
const autoRefresh = shallowRef(true)
const pageNo = ref(1)
const pageSize = ref(20)
let timer: ReturnType<typeof setInterval> | null = null

const totalActive = computed(() => dataSources.value.reduce((sum, item) => sum + toNumber(item.activeCount), 0))
const totalMaxActive = computed(() => dataSources.value.reduce((sum, item) => sum + toNumber(item.maxActive), 0))
const totalExecute = computed(() => sqlList.value.reduce((sum, item) => sum + toNumber(item.executeCount), 0))
const totalError = computed(() => sqlList.value.reduce((sum, item) => sum + toNumber(item.errorCount), 0))
const poolUsage = computed(() => {
  if (totalMaxActive.value <= 0) return 0
  return Math.min(100, Math.round(totalActive.value * 100 / totalMaxActive.value))
})
const pagedSql = computed(() => {
  const start = (pageNo.value - 1) * pageSize.value
  return sqlList.value.slice(start, start + pageSize.value)
})

function toNumber(value: unknown) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function formatNumber(value: unknown) {
  const number = toNumber(value)
  return number.toLocaleString('zh-CN')
}

function formatMillis(value: unknown) {
  const ms = toNumber(value)
  if (ms <= 0) return '-'
  if (ms < 1000) return `${ms} ms`
  if (ms < 60000) return `${(ms / 1000).toFixed(2)} s`
  return `${(ms / 60000).toFixed(2)} min`
}

function formatTime(value: unknown) {
  if (!value) return '-'
  const date = typeof value === 'number' ? new Date(value) : new Date(String(value))
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('zh-CN')
}

async function load(silent = false) {
  if (!silent) loading.value = true
  try {
    const response = await getDruidMonitor({ keyword: keyword.value, sort: sortKey.value, limit: 500 })
    const data = response.data || {}
    dataSources.value = data.dataSources || []
    sqlList.value = data.sqlList || []
    sqlTotal.value = data.sqlTotal ?? sqlList.value.length
    generatedAt.value = data.generatedAt ? formatTime(data.generatedAt) : ''
    errorMessage.value = ''
    if (pageNo.value > 1 && pagedSql.value.length === 0) pageNo.value = 1
  } catch (error) {
    errorMessage.value = error instanceof Error && error.message ? error.message : '数据库监控数据加载失败，请稍后重试'
    if (!silent) ElMessage.error(errorMessage.value)
  } finally {
    loading.value = false
  }
}

async function handleReset() {
  try {
    await resetDruidStats()
    ElMessage.success('数据库监控统计已重置')
    await load()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '重置失败')
  }
}

function applyFilter() {
  pageNo.value = 1
  void load()
}

function syncTimer() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  if (autoRefresh.value) {
    timer = setInterval(() => void load(true), 10000)
  }
}

onMounted(() => {
  void load()
  syncTimer()
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div v-loading="loading" class="monitor-page druid-page">
    <header class="monitor-page__header">
      <div>
        <h1>数据库监控</h1>
        <p>连接池运行状态与 SQL 执行统计（Druid）{{ generatedAt ? `，数据时间 ${generatedAt}` : '' }}</p>
      </div>
      <div class="druid-page__actions">
        <el-switch v-model="autoRefresh" active-text="自动刷新" @change="syncTimer" />
        <el-tooltip content="立即刷新" placement="top">
          <el-button circle :icon="Refresh" aria-label="刷新数据库监控" :loading="loading" @click="load()" />
        </el-tooltip>
        <el-button :disabled="loading" @click="handleReset">
          <el-icon><Refresh /></el-icon>
          重置统计
        </el-button>
      </div>
    </header>

    <el-alert
      v-if="errorMessage"
      class="monitor-page__alert"
      :title="errorMessage"
      type="warning"
      show-icon
      :closable="false"
    />

    <el-row :gutter="16" class="druid-page__stats">
      <el-col :xs="12" :sm="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-card__label">数据源</div>
          <div class="stat-card__value">{{ dataSources.length }}</div>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-card__label">活跃连接 / 上限</div>
          <div class="stat-card__value">{{ totalActive }} / {{ totalMaxActive || '-' }}</div>
          <el-progress
            :percentage="poolUsage"
            :stroke-width="6"
            :show-text="false"
            :color="poolUsage >= 80 ? '#b91c1c' : poolUsage >= 60 ? '#b45309' : '#0f766e'"
          />
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-card__label">SQL 执行总数</div>
          <div class="stat-card__value">{{ formatNumber(totalExecute) }}</div>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-card__label">SQL 错误数</div>
          <div class="stat-card__value" :class="{ 'stat-card__value--danger': totalError > 0 }">
            {{ formatNumber(totalError) }}
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="info-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">连接池</span>
        </div>
      </template>
      <el-table :data="dataSources" size="small" border empty-text="暂无连接池数据">
        <el-table-column prop="name" label="数据源" min-width="140" show-overflow-tooltip />
        <el-table-column prop="dbType" label="类型" width="100" />
        <el-table-column prop="url" label="连接地址" min-width="240" show-overflow-tooltip />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.healthStatus === 'OK' ? 'success' : 'warning'" size="small">
              {{ row.healthStatus === 'OK' ? '正常' : '关注' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="activeCount" label="活跃" width="80" align="right" />
        <el-table-column prop="poolingCount" label="空闲" width="80" align="right" />
        <el-table-column prop="maxActive" label="上限" width="80" align="right" />
        <el-table-column prop="waitThreadCount" label="等待线程" width="100" align="right" />
        <el-table-column prop="executeCount" label="执行次数" width="110" align="right" />
        <el-table-column prop="errorCount" label="错误数" width="90" align="right" />
        <el-table-column prop="connectCount" label="建连次数" width="110" align="right" />
      </el-table>
    </el-card>

    <el-card shadow="never" class="info-card druid-page__sql">
      <template #header>
        <div class="card-header">
          <span class="card-title">SQL 统计（{{ sqlTotal }} 条）</span>
          <div class="druid-page__filters">
            <el-input
              v-model="keyword"
              placeholder="搜索 SQL 或名称"
              clearable
              style="width: 220px"
              @keydown.enter="runOnEnter($event, applyFilter)"
              @clear="applyFilter"
            />
            <el-select v-model="sortKey" style="width: 150px" @change="applyFilter">
              <el-option label="按执行次数" value="executeCount" />
              <el-option label="按总耗时" value="totalTime" />
              <el-option label="按最大耗时" value="maxTimespan" />
              <el-option label="按错误数" value="errorCount" />
            </el-select>
            <el-button type="primary" @click="applyFilter">查询</el-button>
          </div>
        </div>
      </template>

      <el-table :data="pagedSql" size="small" border empty-text="暂无 SQL 执行记录">
        <el-table-column prop="sql" label="SQL" min-width="320" show-overflow-tooltip />
        <el-table-column label="执行次数" width="110" align="right">
          <template #default="{ row }">{{ formatNumber(row.executeCount) }}</template>
        </el-table-column>
        <el-table-column label="错误数" width="90" align="right">
          <template #default="{ row }">
            <span :class="{ 'text-danger': toNumber(row.errorCount) > 0 }">{{ formatNumber(row.errorCount) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="总耗时" width="110" align="right">
          <template #default="{ row }">{{ formatMillis(row.totalTime) }}</template>
        </el-table-column>
        <el-table-column label="平均耗时" width="110" align="right">
          <template #default="{ row }">{{ formatMillis(row.avgTime) }}</template>
        </el-table-column>
        <el-table-column label="最大耗时" width="110" align="right">
          <template #default="{ row }">{{ formatMillis(row.maxTimespan) }}</template>
        </el-table-column>
        <el-table-column label="并发峰值" width="100" align="right">
          <template #default="{ row }">{{ formatNumber(row.concurrentMax) }}</template>
        </el-table-column>
        <el-table-column label="最近执行" width="170">
          <template #default="{ row }">{{ formatTime(row.lastTime) }}</template>
        </el-table-column>
      </el-table>

      <div class="druid-page__pagination">
        <AppPagination
          v-model:current-page="pageNo"
          v-model:page-size="pageSize"
          :total="sqlList.length"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          background
        />
      </div>
    </el-card>
  </div>
</template>

<style scoped>
.druid-page {
  min-width: 0;
}

.druid-page__actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.druid-page__stats {
  margin-bottom: 16px;
}

.stat-card {
  height: 100%;
}

.stat-card__label {
  color: var(--text-secondary);
  font-size: 13px;
}

.stat-card__value {
  margin: 6px 0 8px;
  font-size: 22px;
  font-weight: 650;
  color: var(--text-primary);
}

.stat-card__value--danger {
  color: var(--brand-red-strong);
}

.druid-page__sql {
  margin-top: 16px;
}

.druid-page__filters {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.druid-page__pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.text-danger {
  color: var(--brand-red-strong);
  font-weight: 600;
}

@media (max-width: 768px) {
  .druid-page__filters,
  .druid-page__actions {
    width: 100%;
  }

  .druid-page__filters :deep(.el-input),
  .druid-page__filters :deep(.el-select) {
    width: 100% !important;
  }
}
</style>
