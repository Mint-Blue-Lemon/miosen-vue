<template>
  <div class="grid-panel">
    <div class="grid-panel__header">
      <span class="grid-panel__title">字典类型</span>
      <div class="grid-panel__actions">
        <el-tooltip content="刷新字典类型" placement="top">
          <el-button type="primary" link aria-label="刷新字典类型" @click="handleRefresh">
            <el-icon aria-hidden="true"><Refresh /></el-icon>
          </el-button>
        </el-tooltip>
      </div>
    </div>

    <el-alert v-if="loadError" class="grid-panel__alert" :title="loadError" type="error" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="loadTypeList">重新加载</el-button></template>
    </el-alert>

    <div class="grid-panel__search">
      <el-input
        v-model="searchName"
        placeholder="搜索字典名称"
        clearable
        :prefix-icon="Search"
        @clear="handleSearch"
        @keydown.enter="runOnEnter($event, handleSearch)"
      />
    </div>

    <div class="grid-panel__toolbar">
      <el-button type="primary" size="small" :disabled="submitting || batchDeleting || deletingId !== null" v-hasPermi="[ButtonType.ADD]" @click="handleAdd">
        <el-icon><Plus /></el-icon>新增
      </el-button>
      <el-button
        type="danger"
        size="small"
        :loading="batchDeleting"
        :disabled="!selectedIds.length || batchDeleting || deletingId !== null || submitting"
        v-hasPermi="[ButtonType.DELETE]"
        @click="handleDeleteBatch"
      >
        <el-icon><Delete /></el-icon>删除
      </el-button>
    </div>

    <div class="grid-panel__body">
      <el-table
        ref="tableRef"
        v-loading="loading"
        :data="typeList"
        :row-class-name="rowClassName"
        highlight-current-row
        stripe
        size="small"
        height="100%"
        @row-click="handleRowClick"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="36" />
        <el-table-column prop="name" label="字典名称" min-width="100" show-overflow-tooltip />
        <el-table-column prop="type" label="字典类型" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">
            <el-tag size="small" type="info" effect="plain">{{ row.type }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="70" align="center">
          <template #default="{ row }">
            <DictTag type="sys_common_status" :value="row.status" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" align="center" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" :disabled="batchDeleting || deletingId !== null || submitting" v-hasPermi="[ButtonType.EDIT]" @click.stop="handleEdit(row)">
              编辑
            </el-button>
            <el-button type="danger" link size="small" :loading="deletingId === Number(row.id)" :disabled="batchDeleting || deletingId !== null || submitting" v-hasPermi="[ButtonType.DELETE]" @click.stop="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="grid-panel__footer">
      <AppPagination
        small
        background
        layout="total, prev, pager, next"
        :total="typeTotal"
        :page-size="typeQuery.pageSize"
        v-model:current-page="typeQuery.pageNum"
        @current-change="loadTypeList"
      />
    </div>

    <!-- 新增/编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="min(560px, 94vw)" destroy-on-close class="dict-dialog" :close-on-click-modal="false" :close-on-press-escape="!submitting" :show-close="!submitting" @closed="formRef?.clearValidate()">
      <el-alert v-if="saveError" class="grid-panel__alert" :title="saveError" type="error" show-icon :closable="false" />
      <el-form @submit.prevent ref="formRef" :model="formData" :rules="formRules" label-position="top" class="dict-form" :disabled="submitting">
        <el-form-item label="字典名称" prop="name">
          <el-input v-model="formData.name" placeholder="请输入字典名称" maxlength="50" show-word-limit />
        </el-form-item>
        <el-form-item label="字典类型" prop="type">
          <el-input v-model="formData.type" placeholder="请输入字典类型" :disabled="!!formData.id" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="数据类型" prop="dataType">
          <DictSelect v-model="formData.dataType" type="sys_data_type" />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <DictSelect v-model="formData.status" type="sys_common_status" value-type="number" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="formData.remark" type="textarea" :rows="3" placeholder="请输入备注" maxlength="200" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="submitting" @click="dialogVisible = false" :icon="CircleClose">取消</el-button>
        <el-button type="primary" @click="handleSubmit" :loading="submitting" :icon="Check">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { runOnEnter } from '@/utils/keyboard'
import { validateForm } from '@/utils/form'
import { ref, reactive, onMounted, nextTick } from 'vue'
import { Plus, Delete, Refresh, Search, Check, CircleClose } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { getDictTypePage, saveDictType, deleteDictType } from '@/api/management/dict'
import { ButtonType } from '@/constants/buttonType'
import DictTag from '@/components/business/DictTag.vue'
import DictSelect from '@/components/business/DictSelect.vue'
import { invalidateDictCache } from '@/hooks/useDict'

const emit = defineEmits<{
  select: [dictType: string]
}>()

// ---- 列表 ----
const typeList = ref<any[]>([])
const typeTotal = ref(0)
const typeQuery = reactive({ pageNum: 1, pageSize: 15, name: '' })
const searchName = ref('')
const selectedIds = ref<number[]>([])
const currentRowType = ref('')
const loading = ref(false)
const loadError = ref('')
let listRequestSequence = 0

function normalizeStatus(value: unknown) {
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0
}

async function loadTypeList() {
  const requestSequence = ++listRequestSequence
  loading.value = true
  loadError.value = ''
  try {
    const res = await getDictTypePage({ ...typeQuery })
    const page = res.data as any
    const rows = Array.isArray(page) ? page : page?.records
    if (requestSequence !== listRequestSequence) return
    typeList.value = (Array.isArray(rows) ? rows : []).map((row: any) => ({ ...row, status: normalizeStatus(row.status) }))
    selectedIds.value = []
    typeTotal.value = Number(page?.total) || (Array.isArray(page) ? typeList.value.length : 0)
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      typeList.value = []
      typeTotal.value = 0
      loadError.value = error instanceof Error && error.message ? error.message : '字典类型加载失败，请重试'
    }
  } finally {
    if (requestSequence === listRequestSequence) loading.value = false
  }
}

function handleSearch() {
  typeQuery.name = searchName.value
  typeQuery.pageNum = 1
  loadTypeList()
}

function handleRefresh() {
  loadTypeList()
}

function rowClassName({ row }: { row: any }) {
  return row.type === currentRowType.value ? 'current-row' : ''
}

function handleRowClick(row: any) {
  currentRowType.value = row.type
  emit('select', row.type)
}

function handleSelectionChange(rows: any[]) {
  selectedIds.value = rows.map((r) => Number(r.id)).filter((id) => Number.isFinite(id))
}

// ---- 表单 ----
const dialogVisible = ref(false)
const dialogTitle = ref('')
const formRef = ref<FormInstance>()
const submitting = ref(false)
const saveError = ref('')
const deletingId = ref<number | null>(null)
const batchDeleting = ref(false)

interface DictTypeForm {
  id: number | null
  name: string
  type: string
  dataType: string
  status: number
  remark: string
  version?: number
}

const formData = reactive<DictTypeForm>({
  id: null,
  name: '',
  type: '',
  dataType: 'L',
  status: 0,
  remark: '',
  version: undefined,
})

const formRules: FormRules = {
  name: [{ required: true, whitespace: true, message: '请输入字典名称', trigger: 'blur' }],
  type: [{ required: true, whitespace: true, message: '请输入字典类型', trigger: 'blur' }],
  dataType: [{ required: true, message: '请选择数据类型', trigger: 'change' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }],
}

function resetForm() {
  formData.id = null
  formData.name = ''
  formData.type = ''
  formData.dataType = 'L'
  formData.status = 0
  formData.remark = ''
  formData.version = undefined
}

function handleAdd() {
  if (submitting.value || batchDeleting.value || deletingId.value !== null) return
  saveError.value = ''
  dialogTitle.value = '新增字典类型'
  resetForm()
  dialogVisible.value = true
}

function handleEdit(row: any) {
  if (submitting.value || batchDeleting.value || deletingId.value !== null) return
  saveError.value = ''
  dialogTitle.value = '编辑字典类型'
  Object.assign(formData, {
    id: Number(row.id),
    name: String(row.name || ''),
    type: String(row.type || ''),
    dataType: String(row.dataType || 'L'),
    status: normalizeStatus(row.status),
    remark: String(row.remark || ''),
    version: row.version == null ? undefined : Number(row.version),
  })
  dialogVisible.value = true
}

async function handleDelete(row: any) {
  if (submitting.value || batchDeleting.value || deletingId.value !== null) return
  try {
    await ElMessageBox.confirm(`确认删除字典类型"${row.name}"吗？`, '提示', { type: 'warning' })
    deletingId.value = Number(row.id)
    await deleteDictType(row.id)
    invalidateDictCache(String(row.type || ''))
    ElMessage.success('删除成功')
    if (currentRowType.value === row.type) {
      currentRowType.value = ''
      emit('select', '')
    }
    await loadTypeList()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '字典类型删除失败，请重试')
  } finally {
    deletingId.value = null
  }
}

async function handleDeleteBatch() {
  if (submitting.value || batchDeleting.value || deletingId.value !== null || !selectedIds.value.length) return
  try {
    await ElMessageBox.confirm(`确认删除选中的 ${selectedIds.value.length} 条记录吗？`, '提示', { type: 'warning' })
    batchDeleting.value = true
    for (const id of [...selectedIds.value]) {
      await deleteDictType(id)
    }
    invalidateDictCache()
    ElMessage.success('删除成功')
    selectedIds.value = []
    await loadTypeList()
    if (currentRowType.value && !typeList.value.some(item => String(item.type || '') === currentRowType.value)) {
      currentRowType.value = ''
      emit('select', '')
    }
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '字典类型删除失败，请重试')
    if (batchDeleting.value) {
      invalidateDictCache()
      await loadTypeList()
      if (currentRowType.value && !typeList.value.some(item => String(item.type) === currentRowType.value)) {
        currentRowType.value = ''
        emit('select', '')
      }
    }
  } finally {
    batchDeleting.value = false
  }
}

async function handleSubmit() {
  if (submitting.value || batchDeleting.value || deletingId.value !== null) return
  submitting.value = true
  saveError.value = ''
  try {
    const valid = await validateForm(formRef.value)
    if (!valid) return
    const response = await saveDictType({ ...formData, name: formData.name.trim(), type: formData.type.trim(), status: normalizeStatus(formData.status) })
    if (response.data === false) throw new Error('字典类型未保存，请重新加载后重试')
    invalidateDictCache(String(formData.type || ''))
    ElMessage.success('操作成功')
    dialogVisible.value = false
    await loadTypeList()
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : '字典类型保存失败，请重试'
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadTypeList()
})
</script>

<style scoped>
.grid-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--card-bg);
  border-radius: var(--radius-md);
  border: 1px solid var(--border-light);
  overflow: hidden;
}

.grid-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-light);
  flex-shrink: 0;
}

.grid-panel__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.grid-panel__search {
  padding: 10px 12px 6px;
  flex-shrink: 0;
}

.grid-panel__toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px 8px;
  flex-shrink: 0;
}

.grid-panel__body {
  flex: 1;
  overflow: hidden;
}

.grid-panel__footer {
  display: flex;
  justify-content: flex-end;
  padding: 8px 12px;
  border-top: 1px solid var(--border-light);
  flex-shrink: 0;
}

:deep(.el-table .current-row) > td {
  background-color: var(--el-color-primary-light-9) !important;
}

:deep(.el-table) {
  --el-table-border-color: var(--border-light);
}

:deep(.el-table th.el-table__cell) {
  background: var(--content-bg) !important;
  color: var(--text-regular);
  font-weight: 600;
  font-size: 13px;
}

/* 表单弹窗样式 */
:deep(.dict-dialog .el-dialog__header) {
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-light);
  margin-right: 0;
}
:deep(.dict-dialog .el-dialog__body) {
  padding: 24px 24px 8px;
}
:deep(.dict-dialog .el-dialog__footer) {
  padding: 12px 20px;
  border-top: 1px solid var(--border-light);
}
.dict-form :deep(.el-form-item) {
  margin-bottom: 18px;
}
.dict-form :deep(.el-form-item__label) {
  color: var(--text-regular);
  font-weight: 500;
}
.dict-form :deep(.el-input__wrapper),
.dict-form :deep(.el-textarea__inner) {
  border-radius: 6px;
}
.dict-form :deep(.el-radio-button__inner) {
  padding: 8px 20px;
}
</style>
