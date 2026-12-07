<script setup lang="ts">
import { runOnEnter } from '@/utils/keyboard'
import { onMounted, reactive, ref, shallowRef } from 'vue'
import { Refresh, RefreshRight, View } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import DictSelect from '@/components/business/DictSelect.vue'
import DictTag from '@/components/business/DictTag.vue'
import { getNotifyDelivery, pageNotifyDeliveries, retryNotifyDelivery, type NotifyDelivery } from '@/api/messaging/notifyMaintenance'

const loading = shallowRef(false)
const detailVisible = shallowRef(false)
const retryingId = shallowRef<number>()
const rows = ref<NotifyDelivery[]>([])
const total = shallowRef(0)
const detail = shallowRef<NotifyDelivery>()
const detailTarget = shallowRef<NotifyDelivery>()
const loadError = shallowRef('')
const detailError = shallowRef('')
const query = reactive({ configCode: '', channel: '', status: '', userId: undefined as number | undefined, pageNum: 1, pageSize: 20 })
let listRequestSequence = 0
let detailRequestSequence = 0

function formatDate(value?: string) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
function normalizeDelivery(value: unknown): NotifyDelivery | null {
  if (!value || typeof value !== 'object') return null
  const row = value as any
  if (row.id == null) return null
  return {
    ...row,
    id: Number(row.id),
    status: String(row.status || '').toUpperCase(),
    attemptCount: Number(row.attemptCount) || 0,
    maxAttempts: Number(row.maxAttempts) || 0,
  }
}

function canRetry(row: NotifyDelivery) { const status = String(row.status || '').toUpperCase(); return status === 'FAILED' || status === 'RETRY_WAIT' }

async function loadRows() {
  const requestSequence = ++listRequestSequence
  loading.value = true
  loadError.value = ''
  try {
    const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== '' && value !== undefined))
    const page = (await pageNotifyDeliveries(params)).data
    const rawRows = Array.isArray(page) ? page : page?.records
    if (requestSequence !== listRequestSequence) return
    rows.value = (Array.isArray(rawRows) ? rawRows : []).map(normalizeDelivery).filter((row): row is NotifyDelivery => row !== null)
    total.value = Number(page?.total) || (Array.isArray(page) ? rows.value.length : 0)
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      rows.value = []
      total.value = 0
      loadError.value = error instanceof Error && error.message ? error.message : '投递日志加载失败，请重试'
    }
  } finally { if (requestSequence === listRequestSequence) loading.value = false }
}

function search() { query.pageNum = 1; void loadRows() }
function reset() { Object.assign(query, { configCode: '', channel: '', status: '', userId: undefined, pageNum: 1, pageSize: 20 }); void loadRows() }
async function openDetail(row: NotifyDelivery) {
  const requestSequence = ++detailRequestSequence
  detailTarget.value = row
  detail.value = undefined
  detailError.value = ''
  detailVisible.value = true
  try {
    const response = await getNotifyDelivery(row.id)
    if (requestSequence !== detailRequestSequence) return
    detail.value = normalizeDelivery(response.data) || undefined
    if (!detail.value) detailError.value = '未获取到投递详情，请重试'
  } catch (error) {
    if (requestSequence === detailRequestSequence) detailError.value = error instanceof Error && error.message ? error.message : '投递详情加载失败，请重试'
  }
}
function reloadDetail() {
  if (detailTarget.value) void openDetail(detailTarget.value)
}
async function retry(row: NotifyDelivery) {
  if (retryingId.value != null) return
  try {
    await ElMessageBox.confirm(`确认重新投递记录 #${row.id}？`, '重新投递', { type: 'warning' })
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error('重新投递确认失败')
    return
  }
  retryingId.value = row.id
  try {
    await retryNotifyDelivery(row.id)
    ElMessage.success('已触发重新投递')
    await loadRows()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '重新投递失败，请重试')
  } finally { retryingId.value = undefined }
}

onMounted(loadRows)
</script>

<template>
  <section class="panel">
    <el-alert v-if="loadError" class="panel-alert" :title="loadError" type="error" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="loadRows">重新加载</el-button></template>
    </el-alert>
    <div class="toolbar">
      <el-input v-model="query.configCode" clearable placeholder="通知编码" style="width: 210px" @keydown.enter="runOnEnter($event, search)" />
      <DictSelect v-model="query.channel" type="notify_channel" clearable placeholder="全部渠道" width="130px" />
      <DictSelect v-model="query.status" type="notify_delivery_status" clearable placeholder="全部状态" width="150px" />
      <el-input-number v-model="query.userId" :min="1" controls-position="right" placeholder="用户 ID" style="width: 150px" />
      <el-button type="primary" @click="search">查询</el-button>
      <el-button :icon="Refresh" @click="reset">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="rows" row-key="id">
      <el-table-column prop="id" label="ID" width="90" />
      <el-table-column prop="configCode" label="通知编码" min-width="190" show-overflow-tooltip />
      <el-table-column label="渠道" width="100"><template #default="scope"><DictTag type="notify_channel" :value="scope.row.channel" /></template></el-table-column>
      <el-table-column prop="recipient" label="接收人" min-width="150" />
      <el-table-column label="状态" width="120" align="center"><template #default="scope"><DictTag type="notify_delivery_status" :value="scope.row.status" /></template></el-table-column>
      <el-table-column label="尝试次数" width="105" align="center"><template #default="scope">{{ scope.row.attemptCount }}/{{ scope.row.maxAttempts }}</template></el-table-column>
      <el-table-column prop="lastErrorCode" label="错误码" min-width="150" show-overflow-tooltip />
      <el-table-column label="发送时间" width="180"><template #default="scope">{{ formatDate(scope.row.sentTime || scope.row.createTime) }}</template></el-table-column>
      <el-table-column label="操作" width="110" fixed="right" align="center">
        <template #default="scope">
          <div class="table-actions">
          <el-tooltip content="查看详情"><el-button circle link type="primary" :icon="View" :aria-label="`查看投递记录 ${scope.row.id}`" @click="openDetail(scope.row)" /></el-tooltip>
          <el-tooltip content="重新投递"><el-button circle link type="warning" :icon="RefreshRight" :aria-label="`重新投递记录 ${scope.row.id}`" :disabled="!canRetry(scope.row)" :loading="retryingId === scope.row.id" @click="retry(scope.row)" /></el-tooltip>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <div class="pagination">
      <AppPagination v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @current-change="loadRows" @size-change="search" />
    </div>

    <el-drawer v-model="detailVisible" title="投递详情" size="min(620px, 94vw)">
      <el-alert v-if="detailError" class="panel-alert" :title="detailError" type="error" show-icon :closable="false">
        <template #default><el-button link type="primary" @click="reloadDetail">重新加载</el-button></template>
      </el-alert>
      <el-skeleton v-if="!detail && !detailError" :rows="8" animated />
      <el-descriptions v-else-if="detail" :column="1" border>
        <el-descriptions-item label="投递 ID">{{ detail.id }}</el-descriptions-item>
        <el-descriptions-item label="业务幂等键">{{ detail.businessKey || '-' }}</el-descriptions-item>
        <el-descriptions-item label="租户元数据">{{ detail.tenantId ?? '-' }}</el-descriptions-item>
        <el-descriptions-item label="用户 ID">{{ detail.userId ?? '-' }}</el-descriptions-item>
        <el-descriptions-item label="通知编码">{{ detail.configCode }}</el-descriptions-item>
        <el-descriptions-item label="渠道"><DictTag type="notify_channel" :value="detail.channel" /></el-descriptions-item>
        <el-descriptions-item label="接收人">{{ detail.recipient || '-' }}</el-descriptions-item>
        <el-descriptions-item label="标题">{{ detail.title || '-' }}</el-descriptions-item>
        <el-descriptions-item label="内容"><div class="pre-wrap">{{ detail.content || '-' }}</div></el-descriptions-item>
        <el-descriptions-item label="状态"><DictTag type="notify_delivery_status" :value="detail.status" /></el-descriptions-item>
        <el-descriptions-item label="错误">{{ detail.lastErrorCode || '-' }} {{ detail.lastErrorMessage || '' }}</el-descriptions-item>
        <el-descriptions-item label="供应商 RequestId">{{ detail.providerRequestId || '-' }}</el-descriptions-item>
        <el-descriptions-item label="供应商流水号">{{ detail.providerSerialNo || '-' }}</el-descriptions-item>
        <el-descriptions-item label="下次重试">{{ formatDate(detail.nextRetryTime) }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">{{ formatDate(detail.createTime) }}</el-descriptions-item>
        <el-descriptions-item label="发送时间">{{ formatDate(detail.sentTime) }}</el-descriptions-item>
      </el-descriptions>
    </el-drawer>
  </section>
</template>

<style scoped>
.panel { min-height: 360px; }
.toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 16px; }
.toolbar > * { max-width: 100%; }
.toolbar .el-button + .el-button { margin-left: 0; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.pre-wrap { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
