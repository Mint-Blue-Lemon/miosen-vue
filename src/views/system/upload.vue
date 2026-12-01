<template>
  <div class="table-page">
    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-button type="primary" :disabled="submitting || defaultingConfigId !== null || deleteLoading !== null" v-hasPermi="[ButtonType.ADD]" @click="handleAdd"><el-icon><Plus /></el-icon>新增配置</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="tableData" style="width: 100%">
        <el-table-column prop="name" label="配置名称" min-width="120" show-overflow-tooltip />
        <el-table-column prop="storageType" label="存储类型" width="120" align="center">
          <template #default="scope">
            <DictTag type="sys_storage_type" :value="scope.row.storageType" size="small" />
          </template>
        </el-table-column>
        <el-table-column prop="domain" label="访问域名" min-width="150" show-overflow-tooltip />
        <el-table-column prop="bucket" label="桶名称" width="120" />
        <el-table-column prop="isDefault" label="默认" width="80" align="center">
          <template #default="scope">
            <DictTag type="sys_yes_no" :value="scope.row.isDefault === 1 ? 'Y' : 'N'" size="small" />
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="80" align="center">
          <template #default="scope">
            <DictTag type="sys_common_status" :value="scope.row.status" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" align="center" fixed="right">
          <template #default="scope">
            <div class="table-actions">
              <el-button type="primary" link size="small" :disabled="submitting || defaultingConfigId !== null || deleteLoading !== null" @click="handleEdit(scope.row)" v-hasPermi="[ButtonType.EDIT]">编辑</el-button>
              <el-button
                type="success"
                link
                size="small"
                :loading="defaultingConfigId === Number(scope.row.id)"
                :disabled="scope.row.isDefault === 1 || defaultingConfigId !== null"
                @click="handleSetDefault(scope.row)"
                v-hasPermi="[ButtonType.EDIT]"
              >设为默认</el-button>
              <el-button type="danger" link size="small" :loading="deleteLoading === Number(scope.row.id)" :disabled="submitting || defaultingConfigId !== null || (deleteLoading !== null && deleteLoading !== Number(scope.row.id))" @click="handleDelete(scope.row)" v-hasPermi="[ButtonType.DELETE]">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <AppPagination background layout="total, prev, pager, next" :total="total" :page-size="query.pageSize" v-model:current-page="query.pageNum" @current-change="loadList" />
      </div>
    </el-card>

    <el-alert v-if="loadError" class="page-alert" :title="loadError" type="error" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="loadList">重新加载</el-button></template>
    </el-alert>

    <el-card v-loading="gcConfigLoading" shadow="never" class="table-card" style="margin-top: 16px">
      <template #header><span>文件策略配置</span></template>
      <el-form @submit.prevent label-width="120px" style="max-width: 500px">
        <el-form-item label="重复文件检测">
          <el-switch v-model="gcConfig.dedupEnabled" :disabled="gcConfigSaving" active-text="开启" inactive-text="关闭" @change="saveGcConfig" />
          <span style="margin-left: 8px; color: var(--el-text-color-secondary)">开启后相同MD5文件复用同一条记录</span>
        </el-form-item>
        <el-divider />
        <el-form-item label="垃圾回收策略">
          <el-radio-group v-model="gcConfig.strategy" :disabled="gcConfigSaving" @change="saveGcConfig">
            <el-radio value="immediate">立即删除</el-radio>
            <el-radio value="delay">延迟删除</el-radio>
            <el-radio value="never">不删除</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="保留天数" v-if="gcConfig.strategy === 'delay'">
          <el-input-number v-model="gcConfig.delayDays" :min="1" :max="365" :disabled="gcConfigSaving" @change="saveGcConfig" />
          <span style="margin-left: 8px; color: var(--el-text-color-secondary)">天后自动清理无引用文件</span>
        </el-form-item>
        <el-form-item v-if="gcConfig.strategy === 'immediate'">
          <el-alert title="文件引用归零后将立即被删除，此操作不可恢复" type="warning" :closable="false" show-icon />
        </el-form-item>
      </el-form>
    </el-card>

    <el-dialog :close-on-click-modal="false" :close-on-press-escape="!submitting" :show-close="!submitting" v-model="dialogVisible" :title="dialogTitle" width="min(600px, 94vw)">
      <el-form :disabled="submitting" @submit.prevent ref="formRef" :model="form" :rules="rules" label-width="120px">
        <el-form-item label="配置名称" prop="name"><el-input v-model="form.name" placeholder="请输入配置名称" /></el-form-item>
        <el-form-item label="存储类型" prop="storageType">
          <DictSelect v-model="form.storageType" type="sys_storage_type" placeholder="请选择存储类型" />
        </el-form-item>
        <el-form-item label="访问域名" prop="domain"><el-input v-model="form.domain" placeholder="请输入访问域名" /></el-form-item>
        <el-form-item label="桶名称" v-if="form.storageType !== 'local'"><el-input v-model="form.bucket" placeholder="请输入桶名称" /></el-form-item>
        <el-form-item label="地域节点" v-if="form.storageType !== 'local'"><el-input v-model="form.endpoint" placeholder="请输入地域节点" /></el-form-item>
        <el-form-item label="AccessKey" v-if="form.storageType !== 'local'"><el-input v-model="form.accessKey" :placeholder="accessKeyConfigured ? '已配置，留空保持原值' : '请输入AccessKey'" /></el-form-item>
        <el-form-item label="SecretKey" v-if="form.storageType !== 'local'"><el-input v-model="form.secretKey" :placeholder="secretKeyConfigured ? '已配置，留空保持原值' : '请输入SecretKey'" show-password /></el-form-item>
        <el-form-item label="本地存储路径" v-if="form.storageType === 'local'"><el-input v-model="form.localPath" placeholder="请输入本地存储路径" /></el-form-item>
        <el-form-item label="基础路径"><el-input v-model="form.basePath" placeholder="请输入基础存储路径" /></el-form-item>
        <el-form-item label="文件大小限制(MB)"><el-input-number v-model="maxSizeMB" :min="1" :max="100" /></el-form-item>
        <el-form-item label="允许的文件类型"><el-input v-model="form.allowedTypes" placeholder="jpg,png,gif,pdf" /></el-form-item>
        <el-form-item label="设为默认"><el-switch v-model="form.isDefault" :active-value="1" :inactive-value="0" /></el-form-item>
        <el-form-item label="状态">
          <DictSelect v-model="form.status" type="sys_common_status" />
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" /></el-form-item>
      </el-form>
      <template #footer><el-button :disabled="submitting" @click="dialogVisible = false">取消</el-button><el-button type="primary" :loading="submitting" @click="submitForm">确定</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { getUploadConfigPage, saveUploadConfig, deleteUploadConfig, setDefaultUploadConfig, type UploadConfigSavePayload, type UploadConfigView } from '@/api/management/upload'
import { getConfigByKey, saveConfig } from '@/api/management/config'
import { ButtonType } from '@/constants/buttonType'
import DictTag from '@/components/business/DictTag.vue'
import DictSelect from '@/components/business/DictSelect.vue'

const query = reactive({ pageNum: 1, pageSize: 10 })
const tableData = ref<UploadConfigView[]>([])
const total = ref(0)
const loading = ref(false)
const submitting = ref(false)
const defaultingConfigId = ref<number | null>(null)
const deleteLoading = ref<number | null>(null)
const loadError = ref('')
let listRequestSequence = 0

function normalizeFlag(value: unknown) {
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0
}

async function loadList() {
  const requestSequence = ++listRequestSequence
  loading.value = true
  loadError.value = ''
  try {
    const res = await getUploadConfigPage({ ...query })
    const page = res.data as any
    const rows = Array.isArray(page) ? page : page?.records || page?.list
    if (requestSequence !== listRequestSequence) return
    tableData.value = (Array.isArray(rows) ? rows : []).map((row: any): UploadConfigView => ({
      ...row,
      id: Number(row.id),
      isDefault: normalizeFlag(row.isDefault),
      status: normalizeFlag(row.status),
  }))
    total.value = Number(page?.total) || (Array.isArray(page) ? tableData.value.length : 0)
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      tableData.value = []
      total.value = 0
      loadError.value = error instanceof Error && error.message ? error.message : '上传配置加载失败，请重试'
    }
  } finally {
    if (requestSequence === listRequestSequence) loading.value = false
  }
}

interface UploadConfigForm {
  id: number | null; name: string; storageType: string; domain: string; bucket: string; endpoint: string
  accessKey: string; secretKey: string; basePath: string; localPath: string; maxSize: number
  allowedTypes: string; isDefault: number; status: number; remark: string; version?: number
}

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formRef = ref<FormInstance>()
const accessKeyConfigured = ref(false)
const secretKeyConfigured = ref(false)
const form = reactive<UploadConfigForm>({
  id: null, name: '', storageType: 'oss', domain: '', bucket: '', endpoint: '',
  accessKey: '', secretKey: '', basePath: '', localPath: '', maxSize: 10485760,
  allowedTypes: '', isDefault: 0, status: 0, remark: '', version: undefined
})
const rules: FormRules = {
  name: [{ required: true, message: '请输入配置名称', trigger: 'blur' }],
  storageType: [{ required: true, message: '请选择存储类型', trigger: 'change' }]
}

const maxSizeMB = computed({
  get: () => Math.floor(form.maxSize / 1024 / 1024),
  set: (val: number) => { form.maxSize = val * 1024 * 1024 }
})

function resetForm() {
  form.id = null; form.name = ''; form.storageType = 'oss'; form.domain = ''; form.bucket = ''
  form.endpoint = ''; form.accessKey = ''; form.secretKey = ''; form.basePath = ''; form.localPath = ''
  form.maxSize = 10485760; form.allowedTypes = ''; form.isDefault = 0; form.status = 0; form.remark = ''
  form.version = undefined
  accessKeyConfigured.value = false
  secretKeyConfigured.value = false
}

function handleAdd() { dialogTitle.value = '新增上传配置'; resetForm(); dialogVisible.value = true }
function handleEdit(row: any) {
  dialogTitle.value = '编辑上传配置'
  Object.assign(form, {
    id: row.id == null ? null : Number(row.id),
    name: String(row.name || ''),
    storageType: String(row.storageType || 'oss'),
    domain: String(row.domain || ''),
    bucket: String(row.bucket || ''),
    endpoint: String(row.endpoint || ''),
    accessKey: '',
    secretKey: '',
    basePath: String(row.basePath || ''),
    localPath: String(row.localPath || ''),
    maxSize: Number(row.maxSize) || 10485760,
    allowedTypes: String(row.allowedTypes || ''),
    isDefault: normalizeFlag(row.isDefault),
    status: normalizeFlag(row.status),
    remark: String(row.remark || ''),
    version: row.version == null ? undefined : Number(row.version),
  })
  accessKeyConfigured.value = Boolean(row.accessKeyConfigured)
  secretKeyConfigured.value = Boolean(row.secretKeyConfigured)
  dialogVisible.value = true
}

async function handleDelete(row: any) {
  const configId = Number(row?.id)
  if (!Number.isSafeInteger(configId) || submitting.value || defaultingConfigId.value !== null || deleteLoading.value !== null) return
  try {
    await ElMessageBox.confirm('确认删除该配置吗？', '提示', { type: 'warning' })
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error('删除确认失败，请重试')
    return
  }
  deleteLoading.value = configId
  try {
    await deleteUploadConfig(configId)
    ElMessage.success('删除成功')
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '上传配置删除失败，请重试')
  } finally {
    if (deleteLoading.value === configId) deleteLoading.value = null
  }
}

async function handleSetDefault(row: any) {
  const configId = Number(row.id)
  if (!Number.isFinite(configId) || defaultingConfigId.value !== null || submitting.value || deleteLoading.value !== null) return
  defaultingConfigId.value = configId
  try {
    await setDefaultUploadConfig(configId)
    ElMessage.success('默认配置已更新')
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '默认配置更新失败，请重试')
  } finally {
    if (defaultingConfigId.value === configId) defaultingConfigId.value = null
  }
}

async function submitForm() {
  const valid = await validateForm(formRef.value)
  if (!valid) return
  if (submitting.value) return
  submitting.value = true
  try {
    const payload: UploadConfigSavePayload = {
      id: form.id ?? undefined,
      name: form.name,
      storageType: form.storageType,
      domain: form.domain,
      bucket: form.bucket,
      endpoint: form.endpoint,
      accessKey: form.accessKey,
      secretKey: form.secretKey,
      basePath: form.basePath,
      localPath: form.localPath,
      maxSize: form.maxSize,
      allowedTypes: form.allowedTypes,
      isDefault: normalizeFlag(form.isDefault),
      status: normalizeFlag(form.status),
      remark: form.remark,
      version: form.version,
    }
    await saveUploadConfig(payload)
    ElMessage.success('操作成功')
    dialogVisible.value = false
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '上传配置保存失败，请重试')
  } finally {
    submitting.value = false
  }
}

const gcConfig = reactive({ strategy: 'delay', delayDays: 7, dedupEnabled: true })
const gcConfigLoading = ref(false)
const gcConfigSaving = ref(false)

function getConfigString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

async function loadGcConfig() {
  gcConfigLoading.value = true
  try {
    const [strategyRes, daysRes, dedupRes] = await Promise.all([
      getConfigByKey('sys.file.gc_strategy'),
      getConfigByKey('sys.file.gc_delay_days'),
      getConfigByKey('sys.file.dedup_enabled'),
    ])
    const strategy = getConfigString(strategyRes.data)
    const delayDays = getConfigString(daysRes.data)
    const dedupEnabled = getConfigString(dedupRes.data)
    if (strategy && ['immediate', 'delay', 'never'].includes(strategy)) gcConfig.strategy = strategy
    if (delayDays) gcConfig.delayDays = Number(delayDays) || 7
    if (dedupEnabled) gcConfig.dedupEnabled = dedupEnabled === '1' || dedupEnabled.toLowerCase() === 'true'
  } catch {
    ElMessage.error('文件策略配置加载失败，已保留默认值')
  } finally {
    gcConfigLoading.value = false
  }
}

async function saveGcConfig() {
  if (gcConfigLoading.value || gcConfigSaving.value) return
  gcConfigSaving.value = true
  try {
    await Promise.all([
      saveConfig({ name: '文件GC策略', key: 'sys.file.gc_strategy', value: gcConfig.strategy, type: 'B', status: 0 }),
      saveConfig({ name: 'GC延迟天数', key: 'sys.file.gc_delay_days', value: String(gcConfig.delayDays), type: 'B', status: 0 }),
      saveConfig({ name: '重复文件检测', key: 'sys.file.dedup_enabled', value: String(gcConfig.dedupEnabled), type: 'B', status: 0 }),
    ])
    ElMessage.success('配置已保存')
  } catch {
    ElMessage.error('文件策略配置保存失败')
  } finally {
    gcConfigSaving.value = false
  }
}

onMounted(() => { loadList(); loadGcConfig() })
</script>
