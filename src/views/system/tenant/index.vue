<script setup lang="ts">
import { runOnEnter } from '@/utils/keyboard'
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { Plus, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addTenant,
  createEmptyTenantForm,
  getTenantPage,
  TenantPermission,
  toTenantSavePayload,
  updateTenant,
  updateTenantStatus,
  type TenantFormValue,
  type TenantQueryParams,
  type TenantRecord,
  type TenantStatus,
} from '@/api/management/tenant'
import DictSelect from '@/components/business/DictSelect.vue'
import DictTag from '@/components/business/DictTag.vue'
import TenantFormDialog from './TenantFormDialog.vue'

const tableData = shallowRef<TenantRecord[]>([])
const total = ref(0)
const loading = ref(false)
const listError = ref('')
const dialogVisible = ref(false)
const submitting = ref(false)
const changingStatusId = ref<number>()
const editing = ref(false)
const form = reactive<TenantFormValue>(createEmptyTenantForm())

const queryParams = reactive<TenantQueryParams>({
  pageNum: 1,
  pageSize: 10,
  tenantCode: '',
  name: '',
  status: undefined,
})
let listRequestSequence = 0

function normalizeStatus(value: unknown): TenantStatus {
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0
}

const dialogTitle = computed(() => editing.value ? '编辑租户' : '新增租户')

async function loadData() {
  const requestSequence = ++listRequestSequence
  loading.value = true
  listError.value = ''
  try {
    const res = await getTenantPage({ ...queryParams })
    const page = res.data as any
    const rows = Array.isArray(page) ? page : page?.list || page?.records
    if (requestSequence !== listRequestSequence) return
    tableData.value = (Array.isArray(rows) ? rows : []).map((row: TenantRecord) => ({
      ...row,
      id: Number(row.id),
      status: normalizeStatus(row.status),
    }))
    total.value = Number(page?.total) || (Array.isArray(page) ? tableData.value.length : 0)
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      listError.value = error instanceof Error && error.message ? error.message : '租户列表加载失败'
    }
  } finally {
    if (requestSequence === listRequestSequence) loading.value = false
  }
}

function search() {
  queryParams.pageNum = 1
  void loadData()
}

function resetSearch() {
  Object.assign(queryParams, {
    pageNum: 1,
    pageSize: queryParams.pageSize,
    tenantCode: '',
    name: '',
    status: undefined,
  })
  void loadData()
}

function resetForm() {
  Object.assign(form, createEmptyTenantForm())
}

function openAdd() {
  editing.value = false
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: TenantRecord) {
  editing.value = true
  Object.assign(form, {
    id: row.id,
    tenantCode: row.tenantCode,
    name: row.name,
    contactName: row.contactName || '',
    contactPhone: row.contactPhone || '',
    domain: row.domain || '',
    expireTime: row.expireTime || '',
    status: normalizeStatus(row.status),
    remark: row.remark || '',
    version: row.version,
  } satisfies TenantFormValue)
  dialogVisible.value = true
}

async function submit() {
  if (submitting.value) return
  submitting.value = true
  try {
    const payload = toTenantSavePayload(form)
    if (editing.value) {
      await updateTenant(payload)
    } else {
      await addTenant(payload)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    await loadData()
  } finally {
    submitting.value = false
  }
}

async function changeStatus(row: TenantRecord) {
  if (changingStatusId.value != null) return
  const nextStatus: TenantStatus = normalizeStatus(row.status) === 0 ? 1 : 0
  const action = nextStatus === 0 ? '启用' : '停用'
  try {
    await ElMessageBox.confirm(`确认${action}租户“${row.name}”吗？`, '提示', { type: 'warning' })
    changingStatusId.value = row.id
    await updateTenantStatus({ id: row.id, status: nextStatus, version: row.version })
    ElMessage.success(`${action}成功`)
    await loadData()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error && error.message ? error.message : `${action}失败，请重试`)
    }
  } finally {
    changingStatusId.value = undefined
  }
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="table-page">
      <el-card shadow="never" class="search-card">
        <el-form @submit.prevent :inline="true" :model="queryParams" class="search-form">
          <el-form-item label="租户编码">
            <el-input v-model="queryParams.tenantCode" clearable placeholder="请输入租户编码" @keydown.enter="runOnEnter($event, search)" />
          </el-form-item>
          <el-form-item label="租户名称">
            <el-input v-model="queryParams.name" clearable placeholder="请输入租户名称" @keydown.enter="runOnEnter($event, search)" />
          </el-form-item>
          <el-form-item label="状态">
            <DictSelect
              v-model="queryParams.status"
              type="sys_common_status"
              value-type="number"
              clearable
              placeholder="全部"
              width="120px"
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :icon="Search" v-hasPermi="[TenantPermission.LIST]" @click="search">搜索</el-button>
            <el-button @click="resetSearch">重置</el-button>
          </el-form-item>
        </el-form>
      </el-card>

      <el-card shadow="never" class="table-card">
        <el-alert v-if="listError" class="list-alert" :title="listError" type="warning" show-icon :closable="false">
          <template #default><el-button link type="primary" @click="loadData">重新加载</el-button></template>
        </el-alert>
        <div class="table-toolbar">
          <div class="toolbar-left">
            <el-button type="primary" :icon="Plus" v-hasPermi="[TenantPermission.ADD]" @click="openAdd">新增租户</el-button>
          </div>
        </div>

        <el-table v-loading="loading" :data="tableData" style="width: 100%">
          <el-table-column prop="tenantCode" label="租户编码" min-width="140" show-overflow-tooltip />
          <el-table-column prop="name" label="租户名称" min-width="160" show-overflow-tooltip />
          <el-table-column label="联系人" min-width="180">
            <template #default="{ row }: { row: TenantRecord }">
              <div>{{ row.contactName || '-' }}</div>
              <div class="secondary-text">{{ row.contactPhone || '-' }}</div>
            </template>
          </el-table-column>
          <el-table-column prop="domain" label="域名" min-width="180" show-overflow-tooltip>
            <template #default="{ row }: { row: TenantRecord }">{{ row.domain || '-' }}</template>
          </el-table-column>
          <el-table-column prop="expireTime" label="到期时间" width="180" align="center">
            <template #default="{ row }: { row: TenantRecord }">{{ row.expireTime || '长期有效' }}</template>
          </el-table-column>
          <el-table-column label="状态" width="90" align="center">
            <template #default="{ row }: { row: TenantRecord }">
              <DictTag type="sys_common_status" :value="row.status" />
            </template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip>
            <template #default="{ row }: { row: TenantRecord }">{{ row.remark || '-' }}</template>
          </el-table-column>
          <el-table-column label="操作" width="150" fixed="right" align="center">
            <template #default="{ row }: { row: TenantRecord }">
              <el-button link type="primary" v-hasPermi="[TenantPermission.EDIT]" @click="openEdit(row)">编辑</el-button>
              <el-button
                link
                :type="row.status === 0 ? 'danger' : 'success'"
                :loading="changingStatusId === row.id"
                :disabled="changingStatusId != null"
                v-hasPermi="[TenantPermission.STATUS]"
                @click="changeStatus(row)"
              >
                {{ row.status === 0 ? '停用' : '启用' }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="table-pagination">
          <AppPagination
            v-model:current-page="queryParams.pageNum"
            v-model:page-size="queryParams.pageSize"
            :page-sizes="[10, 20, 50, 100]"
            :total="total"
            layout="total, sizes, prev, pager, next, jumper"
            @size-change="loadData"
            @current-change="loadData"
          />
        </div>
      </el-card>

      <TenantFormDialog
        v-model="dialogVisible"
        :title="dialogTitle"
        :form="form"
        :submitting="submitting"
        :editing="editing"
        @submit="submit"
      />
  </div>
</template>

<style scoped>
.list-alert {
  margin-bottom: 16px;
}
.secondary-text {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 20px;
}
</style>
