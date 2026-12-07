<template>
  <div class="table-page">
    <el-card shadow="never" class="search-card">
      <el-form @submit.prevent :inline="true" :model="query" class="search-form">
        <el-form-item label="路径">
          <el-input v-model="query.path" placeholder="请输入路径" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item label="请求方法">
          <DictSelect v-model="query.httpMethod" type="sys_http_method" placeholder="全部" clearable width="120px" />
        </el-form-item>
        <el-form-item label="服务名">
          <el-select v-model="query.serviceName" placeholder="全部" clearable style="width: 150px">
            <el-option v-for="s in services" :key="s" :label="s" :value="s" />
          </el-select>
        </el-form-item>
        <el-form-item label="接口版本">
          <el-input v-model="query.apiVersion" placeholder="如 1.0 / 2.0" clearable style="width: 160px" />
        </el-form-item>
        <el-form-item label="最近变更">
          <el-select v-model="query.changeType" clearable placeholder="全部" style="width: 150px">
            <el-option v-for="(label, key) in API_CHANGE_LABELS" :key="key" :label="label" :value="key" />
          </el-select>
        </el-form-item>
        <el-form-item label="弃用状态">
          <el-select v-model="query.isDeprecated" placeholder="全部" clearable style="width: 140px">
            <el-option label="未弃用" :value="0" />
            <el-option label="已弃用" :value="1" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadList">搜索</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-alert v-if="loadError" class="page-alert" :title="loadError" type="error" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="reloadPage">重新加载</el-button></template>
    </el-alert>

    <ApiSyncStatus :states="syncStates" />
    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-button type="primary" :loading="syncLoading" :disabled="tableLoading || submitLoading" @click="handleSync"><el-icon><Refresh /></el-icon>同步接口</el-button>
        </div>
      </div>

      <el-table v-loading="tableLoading" :data="tableData" style="width: 100%">
        <el-table-column prop="serviceName" label="服务名" width="120" show-overflow-tooltip />
        <el-table-column prop="httpMethod" label="请求方法" width="100" align="center">
          <template #default="scope">
            <DictTag type="sys_http_method" :value="scope.row.httpMethod" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="可用版本" min-width="150" show-overflow-tooltip>
          <template #default="scope">
            {{ scope.row.availableVersions?.join(' / ') || '暂无可用定义' }}
          </template>
        </el-table-column>
        <el-table-column prop="path" label="路径" min-width="250" show-overflow-tooltip />
        <el-table-column prop="description" label="描述" min-width="180" show-overflow-tooltip />
        <el-table-column label="最近变更" width="140">
          <template #default="{ row }"><el-tag v-if="row.changeType" :type="changeTone(row.changeType)" size="small">{{ API_CHANGE_LABELS[row.changeType] || row.changeType }}</el-tag><span v-else>-</span></template>
        </el-table-column>
        <el-table-column prop="revision" label="修订号" width="90" align="center" />
        <el-table-column prop="changedAt" label="变更时间" width="180" />
        <el-table-column prop="module" label="模块" width="120" show-overflow-tooltip />
        <el-table-column prop="isDeprecated" label="弃用状态" width="100" align="center">
          <template #default="scope">
            <el-tag :type="isEnabledFlag(scope.row.isDeprecated) ? 'warning' : 'success'" size="small">{{ isEnabledFlag(scope.row.isDeprecated) ? '已弃用' : '正常' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="permType" label="权限类型" width="120" align="center">
          <template #default="scope">
            <DictTag type="sys_perm_type" :value="scope.row.permType" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }"><DictTag type="sys_common_status" :value="row.status" size="small" /></template>
        </el-table-column>
        <el-table-column label="操作" width="170" align="center" fixed="right">
          <template #default="scope">
            <el-button type="primary" link size="small" :disabled="syncLoading || submitLoading" @click="handleEdit(scope.row)">设置权限</el-button>
            <el-button type="primary" link size="small" @click="showHistory(scope.row)">变更记录</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <AppPagination v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @current-change="loadList" @size-change="handleSizeChange" />
      </div>
    </el-card>

    <el-dialog :close-on-click-modal="false" :close-on-press-escape="!submitLoading" :show-close="!submitLoading" v-model="dialogVisible" title="设置接口权限" width="min(500px, 94vw)">
      <el-descriptions :column="1" border>
        <el-descriptions-item label="服务名">{{ form.serviceName }}</el-descriptions-item>
        <el-descriptions-item label="请求方法">
          <DictTag type="sys_http_method" :value="form.httpMethod" size="small" />
        </el-descriptions-item>
        <el-descriptions-item label="路径">{{ form.path }}</el-descriptions-item>
        <el-descriptions-item label="描述">{{ form.description || '-' }}</el-descriptions-item>
        <el-descriptions-item label="模块">{{ form.module || '-' }}</el-descriptions-item>
        <el-descriptions-item label="弃用状态">{{ isEnabledFlag(form.isDeprecated) ? '已弃用' : '正常' }}</el-descriptions-item>
        <el-descriptions-item label="弃用说明">{{ form.deprecatedNote || '-' }}</el-descriptions-item>
      </el-descriptions>
      <el-divider />
      <el-form :disabled="submitLoading" @submit.prevent ref="formRef" :model="form" label-width="100px">
        <el-form-item label="权限类型">
          <DictSelect v-model="form.permType" type="sys_perm_type" />
        </el-form-item>
        <el-form-item label="状态">
          <DictSelect v-model="form.status" type="sys_common_status" value-type="number" />
        </el-form-item>
      </el-form>
      <template #footer><el-button :disabled="submitLoading" @click="dialogVisible = false">取消</el-button><el-button type="primary" :loading="submitLoading" @click="submitForm">确定</el-button></template>
    </el-dialog>
    <ApiHistoryDrawer v-model="historyVisible" :api="selectedApi" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, reactive, onMounted } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance } from 'element-plus'
import { getApiPage, getApiServices, getApiSyncStates, syncApis, updateApi, type ApiSyncState } from '@/api/management/api'
import ApiSyncStatus from './api/ApiSyncStatus.vue'
import ApiHistoryDrawer from './api/ApiHistoryDrawer.vue'
import { API_CHANGE_LABELS, changeTone } from './api/apiChanges'
import DictTag from '@/components/business/DictTag.vue'
import DictSelect from '@/components/business/DictSelect.vue'

const services = ref<string[]>([])
const syncStates = ref<ApiSyncState[]>([])
const historyVisible = ref(false)
const selectedApi = ref<{ id: number; path: string; description?: string; apiVersion?: string } | null>(null)
function showHistory(row: any) { selectedApi.value = row; historyVisible.value = true }

const query = reactive({ pageNum: 1, pageSize: 10, path: '', httpMethod: '', serviceName: '', apiVersion: '', changeType: '', isDeprecated: undefined as number | undefined })
const tableData = ref<any[]>([])
const total = ref(0)
const tableLoading = ref(false)
const submitLoading = ref(false)
const syncLoading = ref(false)
const listLoadError = ref('')
const serviceLoadError = ref('')
const syncStateError = ref('')
const loadError = computed(() => listLoadError.value || serviceLoadError.value || syncStateError.value)
let listRequestSequence = 0

function isEnabledFlag(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true' || value === 'TRUE' || value === 'ENABLED'
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

async function loadList() {
  const requestSequence = ++listRequestSequence
  tableLoading.value = true
  listLoadError.value = ''
  try {
    const res = await getApiPage(query)
    if (requestSequence !== listRequestSequence) return
    const page = res.data && typeof res.data === 'object' ? res.data : {}
    const rows = Array.isArray(page.records) ? page.records : Array.isArray(page.list) ? page.list : []
    tableData.value = rows
    total.value = toFiniteNumber(page.total, rows.length)
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      tableData.value = []
      total.value = 0
      listLoadError.value = error instanceof Error && error.message ? error.message : '接口列表加载失败，请重试'
    }
  } finally {
    if (requestSequence === listRequestSequence) tableLoading.value = false
  }
}

function resetQuery() {
  query.path = ''
  query.httpMethod = ''
  query.serviceName = ''
  query.apiVersion = ''
  query.changeType = ''
  query.isDeprecated = undefined
  query.pageNum = 1
  loadList()
}

function handleSizeChange(size: number) {
  query.pageSize = size
  query.pageNum = 1
  loadList()
}

async function handleSync() {
  if (syncLoading.value || tableLoading.value) return
  syncLoading.value = true
  try {
    const res = await syncApis()
    ElMessage.success(res.data || '同步完成')
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '接口同步失败，请重试')
  } finally {
    await loadSyncStates()
    syncLoading.value = false
  }
}

const dialogVisible = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<any>({ id: null, serviceName: '', path: '', apiVersion: '', httpMethod: '', description: '', module: '', isDeprecated: 0, deprecatedNote: '', permType: 0, status: 0, version: undefined })

function handleEdit(row: any) {
  Object.assign(form, {
    id: row?.id ?? null,
    serviceName: String(row?.serviceName ?? ''),
    path: String(row?.path ?? ''),
    apiVersion: String(row?.apiVersion ?? ''),
    httpMethod: String(row?.httpMethod ?? ''),
    description: String(row?.description ?? ''),
    module: String(row?.module ?? ''),
    isDeprecated: toFiniteNumber(row?.isDeprecated),
    deprecatedNote: String(row?.deprecatedNote ?? ''),
    permType: toFiniteNumber(row?.permType),
    status: toFiniteNumber(row?.status),
    version: row?.version,
  })
  dialogVisible.value = true
}

async function submitForm() {
  if (submitLoading.value) return
  submitLoading.value = true
  try {
    await updateApi({
      id: form.id,
      permType: form.permType,
      status: form.status,
      version: form.version,
    })
    ElMessage.success('操作成功')
    dialogVisible.value = false
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '接口权限保存失败，请重试')
  } finally {
    submitLoading.value = false
  }
}

async function loadServices() {
  serviceLoadError.value = ''
  try {
    const response = await getApiServices()
    services.value = Array.isArray(response.data)
      ? response.data.filter((item: unknown): item is string => typeof item === 'string')
      : []
  } catch (error) {
    services.value = []
    serviceLoadError.value = error instanceof Error && error.message ? error.message : '服务列表加载失败，请重试'
  }
}

async function loadSyncStates() {
  syncStateError.value = ''
  try { syncStates.value = (await getApiSyncStates()).data }
  catch (error) { syncStateError.value = error instanceof Error ? error.message : '同步状态加载失败' }
}

function reloadPage() {
  void Promise.all([loadList(), loadServices(), loadSyncStates()])
}

onMounted(() => {
  void Promise.all([loadList(), loadServices(), loadSyncStates()])
})
</script>
