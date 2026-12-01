<template>
  <div class="table-page">
    <el-card shadow="never" class="search-card">
      <el-form @submit.prevent :inline="true" :model="query" class="search-form">
        <el-form-item label="配置名称">
          <el-input v-model="query.name" placeholder="请输入配置名称" clearable style="width: 180px" @keydown.enter="runOnEnter($event, handleSearch)" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSearch">搜索</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-alert v-if="loadError" class="page-alert" :title="loadError" type="error" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="loadList">重新加载</el-button></template>
    </el-alert>

    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-button type="primary" :disabled="submitLoading || deleteLoading !== null || refreshing" v-hasPermi="[ButtonType.ADD]" @click="handleAdd"><el-icon><Plus /></el-icon>新增配置</el-button>
          <el-button v-hasPermi="[ButtonType.REFRESH]" :loading="refreshing" :disabled="submitLoading || deleteLoading !== null" @click="handleRefreshCache"><el-icon><Refresh /></el-icon>刷新缓存</el-button>
        </div>
      </div>

      <el-table v-loading="tableLoading" :data="tableData" style="width: 100%">
        <el-table-column prop="name" label="配置名称" min-width="120" show-overflow-tooltip />
        <el-table-column prop="key" label="配置键" min-width="140" show-overflow-tooltip />
        <el-table-column prop="value" label="配置值" min-width="140" show-overflow-tooltip />
        <el-table-column prop="type" label="配置类型" width="100" align="center">
          <template #default="scope"><DictTag type="sys_config_type" :value="scope.row.type" size="small" /></template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="80" align="center">
          <template #default="scope"><DictTag type="sys_common_status" :value="scope.row.status" size="small" /></template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" min-width="120" show-overflow-tooltip />
        <el-table-column label="操作" width="150" align="center" fixed="right">
          <template #default="scope">
            <div class="table-actions">
              <el-button type="primary" link size="small" :disabled="submitLoading || deleteLoading !== null || refreshing" @click="handleEdit(scope.row)" v-hasPermi="[ButtonType.EDIT]">编辑</el-button>
              <el-button type="danger" link size="small" :loading="deleteLoading === Number(scope.row.id)" :disabled="submitLoading || refreshing || (deleteLoading !== null && deleteLoading !== Number(scope.row.id))" @click="handleDelete(scope.row)" v-hasPermi="[ButtonType.DELETE]">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <AppPagination v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @current-change="loadList" @size-change="handleSizeChange" />
      </div>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="min(560px, 94vw)" destroy-on-close :close-on-click-modal="false" :close-on-press-escape="!submitLoading" :show-close="!submitLoading" @closed="formRef?.clearValidate()">
      <el-alert v-if="saveError" :title="saveError" type="error" show-icon :closable="false" class="page-alert" />
      <el-form @submit.prevent ref="formRef" :model="form" :rules="rules" label-position="top" :disabled="submitLoading">
        <el-form-item label="配置名称" prop="name"><el-input v-model="form.name" placeholder="请输入配置名称" maxlength="100" /></el-form-item>
        <el-form-item label="配置键" prop="key"><el-input v-model="form.key" placeholder="请输入配置键" :disabled="!!form.id" maxlength="100" /></el-form-item>
        <el-form-item label="配置值" prop="value"><el-input v-model="form.value" placeholder="请输入配置值" type="textarea" :rows="3" maxlength="500" show-word-limit /></el-form-item>
        <el-form-item label="配置类型" prop="type">
          <DictSelect v-model="form.type" type="sys_config_type" />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <DictSelect v-model="form.status" type="sys_common_status" value-type="number" />
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" maxlength="500" :rows="2" show-word-limit /></el-form-item>
      </el-form>
      <template #footer><el-button :disabled="submitLoading" @click="dialogVisible = false">取消</el-button><el-button type="primary" :loading="submitLoading" @click="submitForm">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { runOnEnter } from '@/utils/keyboard'
import { validateForm } from '@/utils/form'
import { ref, reactive, onMounted } from 'vue'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { getConfigPage, saveConfig, deleteConfig, refreshConfigCache } from '@/api/management/config'
import { ButtonType } from '@/constants/buttonType'
import DictTag from '@/components/business/DictTag.vue'
import DictSelect from '@/components/business/DictSelect.vue'

const query = reactive({ pageNum: 1, pageSize: 10, name: '' })
const tableData = ref<any[]>([])
const total = ref(0)
const tableLoading = ref(false)
const submitLoading = ref(false)
const refreshing = ref(false)
const loadError = ref('')
const saveError = ref('')
const deleteLoading = ref<number | null>(null)
let listRequestSequence = 0

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

async function loadList() {
  const requestSequence = ++listRequestSequence
  tableLoading.value = true
  loadError.value = ''
  try {
    const res = await getConfigPage({ ...query })
    if (requestSequence !== listRequestSequence) return
    const page = res.data && typeof res.data === 'object' ? res.data : {}
    const rows = Array.isArray(page.records) ? page.records : Array.isArray(page.list) ? page.list : []
    tableData.value = rows
    total.value = toFiniteNumber(page.total, rows.length)
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      tableData.value = []
      total.value = 0
      loadError.value = error instanceof Error && error.message ? error.message : '系统配置加载失败，请重试'
    }
  } finally {
    if (requestSequence === listRequestSequence) tableLoading.value = false
  }
}
function resetQuery() { query.name = ''; query.pageNum = 1; loadList() }
function handleSearch() { query.pageNum = 1; void loadList() }
function handleSizeChange(size: number) { query.pageSize = size; query.pageNum = 1; loadList() }

interface ConfigForm { id: number | null; name: string; key: string; value: string; type: string; status: number; remark: string; version?: number }
const dialogVisible = ref(false)
const dialogTitle = ref('')
const formRef = ref<FormInstance>()
const form = reactive<ConfigForm>({ id: null, name: '', key: '', value: '', type: 'S', status: 0, remark: '' })
const rules: FormRules = {
  name: [{ required: true, whitespace: true, message: '请输入配置名称', trigger: 'blur' }],
  key: [{ required: true, whitespace: true, message: '请输入配置键', trigger: 'blur' }],
  type: [{ required: true, message: '请选择配置类型', trigger: 'change' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }],
}

function resetForm() { form.id = null; form.name = ''; form.key = ''; form.value = ''; form.type = 'S'; form.status = 0; form.remark = ''; form.version = undefined }
function handleAdd() { saveError.value = ''; dialogTitle.value = '新增配置'; resetForm(); dialogVisible.value = true }
function handleEdit(row: any) {
  saveError.value = ''
  dialogTitle.value = '编辑配置'
  Object.assign(form, {
    id: row?.id ?? null,
    name: String(row?.name ?? ''),
    key: String(row?.key ?? ''),
    value: String(row?.value ?? ''),
    type: String(row?.type ?? 'S'),
    status: toFiniteNumber(row?.status),
    remark: String(row?.remark ?? ''),
    version: row?.version,
  })
  dialogVisible.value = true
}
async function handleDelete(row: any) {
  const configId = Number(row?.id)
  if (!Number.isSafeInteger(configId) || submitLoading.value || refreshing.value || deleteLoading.value !== null) return
  try {
    await ElMessageBox.confirm('确认删除该配置吗？', '提示', { type: 'warning' })
    deleteLoading.value = configId
    await deleteConfig(configId)
    ElMessage.success('删除成功')
    await loadList()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '配置删除失败，请重试')
  } finally {
    if (deleteLoading.value === configId) deleteLoading.value = null
  }
}
async function submitForm() {
  if (submitLoading.value || deleteLoading.value !== null || refreshing.value) return
  submitLoading.value = true
  saveError.value = ''
  try {
    const valid = await validateForm(formRef.value)
    if (!valid) return
    const response = await saveConfig({
      id: form.id ?? undefined,
      name: form.name.trim(),
      key: form.key.trim(),
      value: form.value,
      type: form.type,
      status: form.status,
      remark: form.remark,
      version: form.version,
    })
    if (response.data === false) throw new Error('配置未保存，记录可能已被修改，请重新加载后重试')
    ElMessage.success('操作成功')
    dialogVisible.value = false
    await loadList()
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : '配置保存失败，请重试'
  } finally {
    submitLoading.value = false
  }
}
async function handleRefreshCache() {
  if (refreshing.value || submitLoading.value || deleteLoading.value !== null) return
  refreshing.value = true
  try {
    await refreshConfigCache()
    ElMessage.success('缓存已刷新')
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '缓存刷新失败，请重试')
  } finally {
    refreshing.value = false
  }
}
onMounted(() => { loadList() })
</script>

<style scoped>
</style>
