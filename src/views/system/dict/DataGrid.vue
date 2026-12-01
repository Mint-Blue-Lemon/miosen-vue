<template>
  <div class="grid-panel">
    <div class="grid-panel__header">
      <span class="grid-panel__title">字典数据</span>
      <el-tag v-if="dictType" size="small" type="primary" effect="plain" class="grid-panel__tag">
        {{ dictType }}
      </el-tag>
      <div class="grid-panel__actions">
        <el-tooltip content="刷新字典数据" placement="top">
          <el-button type="primary" link aria-label="刷新字典数据" @click="handleRefresh" :disabled="!dictType">
            <el-icon aria-hidden="true"><Refresh /></el-icon>
          </el-button>
        </el-tooltip>
      </div>
    </div>

    <el-alert v-if="loadError" class="grid-panel__alert" :title="loadError" type="error" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="loadDataList">重新加载</el-button></template>
    </el-alert>

    <template v-if="dictType">
      <div class="grid-panel__search">
        <el-input
          v-model="searchLabel"
          placeholder="搜索字典标签"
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
          v-loading="loading"
          :data="dataList"
          stripe
          size="small"
          height="100%"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="36" />
          <el-table-column prop="label" label="字典标签" min-width="100" show-overflow-tooltip />
          <el-table-column prop="value" label="字典键值" min-width="80" show-overflow-tooltip>
            <template #default="{ row }">
              <el-tag size="small" type="info" effect="plain">{{ row.value }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="样式" width="120" align="center">
            <template #default="{ row }">
              <el-tag
                v-if="row.label"
                :type="(row.listClass || undefined) as any"
                :class="row.cssClass || undefined"
                size="small"
                effect="dark"
              >{{ row.label }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="orderNum" label="排序" width="60" align="center" />
          <el-table-column prop="status" label="状态" width="70" align="center">
            <template #default="{ row }">
              <DictTag type="sys_common_status" :value="row.status" size="small" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="100" align="center" fixed="right">
            <template #default="{ row }">
              <el-button type="primary" link size="small" :disabled="batchDeleting || deletingId !== null || submitting" v-hasPermi="[ButtonType.EDIT]" @click="handleEdit(row)">
                编辑
              </el-button>
              <el-button type="danger" link size="small" :loading="deletingId === Number(row.id)" :disabled="batchDeleting || deletingId !== null || submitting" v-hasPermi="[ButtonType.DELETE]" @click="handleDelete(row)">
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
          :total="dataTotal"
          :page-size="dataQuery.pageSize"
          v-model:current-page="dataQuery.pageNum"
          @current-change="loadDataList"
        />
      </div>
    </template>

    <template v-else>
      <div class="grid-panel__empty">
        <el-empty description="请在左侧选择字典类型" :image-size="120" />
      </div>
    </template>

    <!-- 新增/编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="min(560px, 94vw)" destroy-on-close class="dict-dialog" :close-on-click-modal="false" :close-on-press-escape="!submitting" :show-close="!submitting" @closed="formRef?.clearValidate()">
      <el-alert v-if="saveError" class="grid-panel__alert" :title="saveError" type="error" show-icon :closable="false" />
      <el-form @submit.prevent ref="formRef" :model="formData" :rules="formRules" label-position="top" class="dict-form" :disabled="submitting">
        <el-form-item label="所属字典">
          <el-input :model-value="formData.type" disabled />
        </el-form-item>
        <el-form-item label="字典标签" prop="label">
          <el-input v-model="formData.label" placeholder="请输入字典标签" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="字典键值" prop="value">
          <el-input v-model="formData.value" placeholder="请输入字典键值" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="颜色类型">
          <el-select v-model="formData.listClass" placeholder="选择颜色类型" clearable style="width: 100%">
            <el-option v-for="item in tagTypeOptions" :key="item.value" :label="item.label" :value="item.value">
              <div style="display: flex; align-items: center; gap: 8px">
                <el-tag v-if="item.value" :type="item.value as any" size="small" effect="dark">{{ item.label }}</el-tag>
                <span v-else>{{ item.label }}</span>
              </div>
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="CSS Class">
          <el-input v-model="formData.cssClass" placeholder="自定义CSS类名，如 btn-success" maxlength="100" />
        </el-form-item>
        <el-form-item label="效果预览" v-if="formData.label">
          <div class="preview-area">
            <el-tag :type="(formData.listClass || undefined) as any" :class="formData.cssClass || undefined" effect="dark" size="default">
              {{ formData.label }}
            </el-tag>
            <el-tag :type="(formData.listClass || undefined) as any" :class="formData.cssClass || undefined" effect="light" size="default">
              {{ formData.label }}
            </el-tag>
            <el-tag :type="(formData.listClass || undefined) as any" :class="formData.cssClass || undefined" effect="plain" size="default">
              {{ formData.label }}
            </el-tag>
          </div>
        </el-form-item>
        <el-form-item label="排序" prop="orderNum">
          <el-input-number v-model="formData.orderNum" :min="0" :max="999" controls-position="right" style="width: 100%" />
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
import { ref, reactive, watch } from 'vue'
import { Plus, Delete, Refresh, Search, Check, CircleClose } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { getDictDataPage, saveDictData, deleteDictData } from '@/api/management/dict'
import { ButtonType } from '@/constants/buttonType'
import DictTag from '@/components/business/DictTag.vue'
import DictSelect from '@/components/business/DictSelect.vue'
import { invalidateDictCache } from '@/hooks/useDict'

const props = defineProps<{
  dictType?: string
}>()

// ---- 列表 ----
const dataList = ref<any[]>([])
const dataTotal = ref(0)
const dataQuery = reactive({ pageNum: 1, pageSize: 15, type: '', label: '' })
const searchLabel = ref('')
const selectedIds = ref<number[]>([])
const loading = ref(false)
const loadError = ref('')
let dataRequestSequence = 0

function normalizeStatus(value: unknown) {
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0
}

async function loadDataList() {
  const dictType = props.dictType
  const requestSequence = ++dataRequestSequence
  if (!dictType) {
    dataList.value = []
    dataTotal.value = 0
    loadError.value = ''
    loading.value = false
    return
  }
  dataQuery.type = dictType
  loading.value = true
  loadError.value = ''
  try {
    const res = await getDictDataPage({ ...dataQuery })
    const page = res.data as any
    const rows = Array.isArray(page) ? page : page?.records
    if (requestSequence !== dataRequestSequence || props.dictType !== dictType) return
    dataList.value = (Array.isArray(rows) ? rows : []).map((row: any) => ({ ...row, status: normalizeStatus(row.status) }))
    selectedIds.value = []
    dataTotal.value = Number(page?.total) || (Array.isArray(page) ? dataList.value.length : 0)
  } catch (error) {
    if (requestSequence === dataRequestSequence && props.dictType === dictType) {
      dataList.value = []
      dataTotal.value = 0
      loadError.value = error instanceof Error && error.message ? error.message : '字典数据加载失败，请重试'
    }
  } finally {
    if (requestSequence === dataRequestSequence) loading.value = false
  }
}

function handleSearch() {
  dataQuery.label = searchLabel.value
  dataQuery.pageNum = 1
  loadDataList()
}

function handleRefresh() {
  loadDataList()
}

function handleSelectionChange(rows: any[]) {
  selectedIds.value = rows.map((r) => Number(r.id)).filter((id) => Number.isFinite(id))
}

// 监听 dictType 变化，重新查询
watch(
  () => props.dictType,
  (val) => {
    selectedIds.value = []
    if (val) {
      dataQuery.pageNum = 1
      searchLabel.value = ''
      dataQuery.label = ''
      loadDataList()
    } else {
      dataRequestSequence++
      dataList.value = []
      dataTotal.value = 0
      selectedIds.value = []
      loadError.value = ''
    }
  },
  { immediate: true },
)

// ---- 表单 ----
const dialogVisible = ref(false)
const dialogTitle = ref('')
const formRef = ref<FormInstance>()
const submitting = ref(false)
const saveError = ref('')
const deletingId = ref<number | null>(null)
const batchDeleting = ref(false)

interface DictDataForm {
  id: number | null
  type: string
  label: string
  value: string
  orderNum: number
  status: number
  remark: string
  cssClass: string
  listClass: string
  version?: number
}

const formData = reactive<DictDataForm>({
  id: null,
  type: '',
  label: '',
  value: '',
  orderNum: 0,
  status: 0,
  remark: '',
  cssClass: '',
  listClass: '',
  version: undefined,
})

const tagTypeOptions = [
  { label: '默认', value: '' },
  { label: '主要', value: 'primary' },
  { label: '成功', value: 'success' },
  { label: '警告', value: 'warning' },
  { label: '危险', value: 'danger' },
  { label: '信息', value: 'info' },
]

const formRules: FormRules = {
  label: [{ required: true, whitespace: true, message: '请输入字典标签', trigger: 'blur' }],
  value: [{ required: true, whitespace: true, message: '请输入字典键值', trigger: 'blur' }],
  orderNum: [{ required: true, message: '请输入排序', trigger: 'change' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }],
}

function handleAdd() {
  if (submitting.value || batchDeleting.value || deletingId.value !== null || !props.dictType) return
  saveError.value = ''
  dialogTitle.value = '新增字典数据'
  formData.id = null
  formData.type = props.dictType || ''
  formData.label = ''
  formData.value = ''
  formData.orderNum = 0
  formData.status = 0
  formData.remark = ''
  formData.cssClass = ''
  formData.listClass = ''
  formData.version = undefined
  dialogVisible.value = true
}

function handleEdit(row: any) {
  if (submitting.value || batchDeleting.value || deletingId.value !== null) return
  saveError.value = ''
  dialogTitle.value = '编辑字典数据'
  Object.assign(formData, {
    id: Number(row.id),
    type: String(row.type || props.dictType || ''),
    label: String(row.label || ''),
    value: String(row.value ?? ''),
    orderNum: Number(row.orderNum) || 0,
    status: normalizeStatus(row.status),
    remark: String(row.remark || ''),
    cssClass: String(row.cssClass || ''),
    listClass: String(row.listClass || ''),
    version: row.version == null ? undefined : Number(row.version),
  })
  dialogVisible.value = true
}

async function handleDelete(row: any) {
  if (submitting.value || batchDeleting.value || deletingId.value !== null) return
  try {
    await ElMessageBox.confirm(`确认删除字典数据"${row.label}"吗？`, '提示', { type: 'warning' })
    deletingId.value = Number(row.id)
    await deleteDictData(row.id)
    invalidateDictCache(props.dictType)
    ElMessage.success('删除成功')
    await loadDataList()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '字典数据删除失败，请重试')
  } finally {
    deletingId.value = null
  }
}

async function handleDeleteBatch() {
  if (submitting.value || batchDeleting.value || deletingId.value !== null || !selectedIds.value.length) return
  const dictType = props.dictType
  const ids = [...selectedIds.value]
  try {
    await ElMessageBox.confirm(`确认删除选中的 ${selectedIds.value.length} 条记录吗？`, '提示', { type: 'warning' })
    batchDeleting.value = true
    for (const id of ids) {
      await deleteDictData(id)
    }
    invalidateDictCache(dictType)
    ElMessage.success('删除成功')
    selectedIds.value = []
    await loadDataList()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '字典数据删除失败，请重试')
    if (batchDeleting.value) {
      invalidateDictCache(dictType)
      await loadDataList()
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
    const dictType = formData.type || props.dictType || ''
    const response = await saveDictData({ ...formData, type: dictType, label: formData.label.trim(), status: normalizeStatus(formData.status) })
    if (response.data === false) throw new Error('字典数据未保存，请重新加载后重试')
    invalidateDictCache(dictType)
    ElMessage.success('操作成功')
    dialogVisible.value = false
    await loadDataList()
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : '字典数据保存失败，请重试'
  } finally {
    submitting.value = false
  }
}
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
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-light);
  flex-shrink: 0;
}

.grid-panel__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.grid-panel__tag {
  flex-shrink: 0;
}

.grid-panel__actions {
  margin-left: auto;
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

.grid-panel__empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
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

.preview-area {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
