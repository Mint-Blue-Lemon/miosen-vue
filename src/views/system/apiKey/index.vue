<template>
  <div class="table-page">
    <el-card shadow="never" class="table-card">
      <el-alert v-if="loadError" class="page-alert" :title="loadError" type="warning" show-icon :closable="false">
        <template #default><el-button link type="primary" @click="loadList">重新加载</el-button></template>
      </el-alert>

      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-input v-model="query.keyName" placeholder="密钥名称" clearable style="width: 200px" @keydown.enter="runOnEnter($event, handleSearch)" @clear="handleSearch" />
          <el-select v-model="query.status" placeholder="状态" clearable style="width: 140px" @change="handleSearch">
            <el-option label="正常" :value="0" />
            <el-option label="停用" :value="1" />
          </el-select>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </div>
        <div class="toolbar-right">
          <el-button type="primary" :icon="Plus" @click="openCreate">新增密钥</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="tableData" style="width: 100%" empty-text="暂无 API 密钥">
        <el-table-column prop="keyName" label="密钥名称" min-width="150" show-overflow-tooltip />
        <el-table-column label="密钥值" min-width="280">
          <template #default="scope">
            <div class="secret-cell">
              <span class="secret-text">{{ visibleSecrets[scope.row.id] ? scope.row.keySecret : maskSecret(scope.row.keySecret) }}</span>
              <el-button link type="primary" size="small" @click="toggleSecret(scope.row)">
                {{ visibleSecrets[scope.row.id] ? '隐藏' : '显示' }}
              </el-button>
              <el-button link type="primary" size="small" @click="copySecret(scope.row)">复制</el-button>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="roleFlag" label="绑定角色" width="170" align="center">
          <template #default="scope">
            <el-tag v-if="scope.row.roleFlag" size="small" type="info">{{ roleLabel(scope.row) }}</el-tag>
            <span v-else class="muted">-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="scope">
            <el-tag size="small" :type="scope.row.status === 0 ? 'success' : 'info'">
              {{ scope.row.status === 0 ? '正常' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="expireTime" label="过期时间" width="180" align="center">
          <template #default="scope">
            <span :class="{ expired: isExpired(scope.row) }">{{ formatDateTime(scope.row.expireTime) || '永不过期' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="描述" min-width="160" show-overflow-tooltip />
        <el-table-column label="创建时间" width="180" align="center">
          <template #default="scope">{{ formatDateTime(scope.row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="220" align="center" fixed="right">
          <template #default="scope">
            <div class="table-actions">
              <el-button type="primary" link size="small" @click="openEdit(scope.row)">编辑</el-button>
              <el-button
                v-if="scope.row.status === 0"
                type="warning"
                link
                size="small"
                :loading="statusLoadingId === scope.row.id"
                @click="handleToggle(scope.row, 1)"
              >停用</el-button>
              <el-button
                v-else
                type="success"
                link
                size="small"
                :loading="statusLoadingId === scope.row.id"
                @click="handleToggle(scope.row, 0)"
              >启用</el-button>
              <el-button type="danger" link size="small" @click="handleDelete(scope.row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <AppPagination
          v-model:current-page="query.pageNum"
          v-model:page-size="query.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="total"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="loadList"
          @size-change="handleSizeChange"
        />
      </div>
    </el-card>

    <el-dialog :close-on-click-modal="false" :close-on-press-escape="!submitLoading" :show-close="!submitLoading" v-model="formVisible" :title="form.id ? '编辑密钥' : '新增密钥'" width="560px" destroy-on-close>
      <el-form :disabled="submitLoading" @submit.prevent ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-form-item label="密钥名称" prop="keyName">
          <el-input v-model="form.keyName" maxlength="100" show-word-limit placeholder="例如：内部系统集成" />
        </el-form-item>
        <el-form-item label="绑定角色" prop="roleFlag">
          <el-select v-model="form.roleFlag" placeholder="请选择角色" style="width: 100%" @change="handleRoleChange">
            <el-option v-for="item in roleOptions" :key="item.flag" :label="item.name" :value="item.flag" />
          </el-select>
          <div class="field-hint">密钥调用时将以该角色的权限访问接口，请谨慎授予高权限角色。</div>
        </el-form-item>
        <el-form-item label="过期时间">
          <el-date-picker
            v-model="form.expireTime"
            type="datetime"
            placeholder="不填表示永不过期"
            value-format="YYYY-MM-DDTHH:mm:ss"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="用途说明" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="submitLoading" @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="secretVisible" title="密钥创建成功" width="520px">
      <el-alert type="warning" :closable="false" show-icon title="请立即复制并妥善保存，离开后仍可再次查看，但请勿对外泄露。" />
      <div class="secret-box">
        <span class="secret-value">{{ createdSecret }}</span>
        <el-button type="primary" link @click="copyText(createdSecret)">复制</el-button>
      </div>
      <template #footer>
        <el-button type="primary" @click="secretVisible = false">知道了</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { runOnEnter } from '@/utils/keyboard'
import { validateForm } from '@/utils/form'
import { useClipboard } from '@/hooks/useClipboard'
import { onMounted, reactive, ref, shallowRef } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Search } from '@element-plus/icons-vue'
import type { FormInstance, FormRules } from 'element-plus'
import {
  createApiKey,
  deleteApiKey,
  disableApiKey,
  enableApiKey,
  getApiKeyPage,
  updateApiKey,
} from '@/api/management/apiKey'
import { getRoleList } from '@/api/management/user'

interface ApiKeyRow {
  id: number
  keyName: string
  keySecret?: string
  roleId?: number | null
  roleFlag?: string | null
  status?: number
  expireTime?: string | null
  description?: string | null
  version?: number
  createTime?: string | null
}

interface RoleOptionItem {
  id: number
  name: string
  flag: string
}

const query = reactive({ pageNum: 1, pageSize: 10, keyName: '', status: undefined as number | undefined })
const tableData = shallowRef<ApiKeyRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
const submitLoading = ref(false)
const statusLoadingId = ref<number | null>(null)
const visibleSecrets = reactive<Record<number, boolean>>({})

const formVisible = ref(false)
const secretVisible = ref(false)
const createdSecret = ref('')
const formRef = ref<FormInstance>()
const roleOptions = shallowRef<RoleOptionItem[]>([])

const form = reactive({
  id: 0,
  keyName: '',
  roleFlag: '',
  roleId: null as number | null,
  expireTime: null as string | null,
  description: '',
  version: 0,
})

const formRules: FormRules = {
  keyName: [
    { required: true, message: '请输入密钥名称', trigger: 'blur' },
    { min: 2, max: 100, message: '密钥名称长度需在 2 到 100 个字符之间', trigger: 'blur' },
  ],
  roleFlag: [{ required: true, message: '请选择绑定角色', trigger: 'change' }],
}

function maskSecret(secret?: string) {
  if (!secret) return '-'
  if (secret.length <= 12) return `${secret.slice(0, 4)}****`
  return `${secret.slice(0, 8)}${'*'.repeat(12)}${secret.slice(-4)}`
}

function formatDateTime(value?: string | null) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function isExpired(row: ApiKeyRow) {
  if (!row.expireTime) return false
  const time = new Date(row.expireTime).getTime()
  return Number.isFinite(time) && time < Date.now()
}

function roleLabel(row: ApiKeyRow) {
  const matched = roleOptions.value.find((item) => item.flag === row.roleFlag)
  return matched ? matched.name : (row.roleFlag || '-')
}

async function loadList() {
  loading.value = true
  loadError.value = ''
  try {
    const res: any = await getApiKeyPage({
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      keyName: query.keyName || undefined,
      status: query.status,
    })
    const page = res?.data || {}
    const records = Array.isArray(page) ? page : Array.isArray(page.records) ? page.records : []
    tableData.value = records
    total.value = Number(page.total) || (Array.isArray(page) ? records.length : 0)
  } catch (error) {
    tableData.value = []
    total.value = 0
    loadError.value = error instanceof Error && error.message ? error.message : '密钥列表加载失败，请重试'
  } finally {
    loading.value = false
  }
}

async function loadRoles() {
  try {
    const res: any = await getRoleList()
    const list = Array.isArray(res?.data) ? res.data : []
    roleOptions.value = list
      .filter((item: any) => item && item.flag)
      .map((item: any) => ({ id: Number(item.id) || 0, name: item.name || item.flag, flag: item.flag }))
  } catch {
    roleOptions.value = []
  }
}

function handleSearch() {
  query.pageNum = 1
  loadList()
}

function handleReset() {
  query.keyName = ''
  query.status = undefined
  handleSearch()
}

function handleSizeChange(size: number) {
  query.pageSize = size
  query.pageNum = 1
  loadList()
}

function toggleSecret(row: ApiKeyRow) {
  visibleSecrets[row.id] = !visibleSecrets[row.id]
}

const { copy: copyText } = useClipboard()

function copySecret(row: ApiKeyRow) {
  copyText(row.keySecret || '')
}

function resetForm() {
  form.id = 0
  form.keyName = ''
  form.roleFlag = ''
  form.roleId = null
  form.expireTime = null
  form.description = ''
  form.version = 0
}

function openCreate() {
  resetForm()
  formVisible.value = true
}

function openEdit(row: ApiKeyRow) {
  form.id = row.id
  form.keyName = row.keyName || ''
  form.roleFlag = row.roleFlag || ''
  form.roleId = row.roleId ?? null
  form.expireTime = row.expireTime ? String(row.expireTime).slice(0, 19) : null
  form.description = row.description || ''
  form.version = row.version || 0
  formVisible.value = true
}

function handleRoleChange(flag: string) {
  const matched = roleOptions.value.find((item) => item.flag === flag)
  form.roleId = matched ? matched.id : null
}

async function handleSubmit() {
  if (!formRef.value) return
  const valid = await validateForm(formRef.value)
  if (!valid) return
  submitLoading.value = true
  try {
    const payload = {
      keyName: form.keyName.trim(),
      roleId: form.roleId,
      roleFlag: form.roleFlag,
      expireTime: form.expireTime || null,
      description: form.description?.trim() || null,
    }
    if (form.id) {
      await updateApiKey({ ...payload, id: form.id, version: form.version })
      ElMessage.success('密钥已更新')
      formVisible.value = false
      await loadList()
    } else {
      const res: any = await createApiKey(payload)
      createdSecret.value = res?.data?.keySecret || ''
      formVisible.value = false
      secretVisible.value = Boolean(createdSecret.value)
      ElMessage.success('密钥创建成功')
      await loadList()
    }
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '保存失败，请重试')
  } finally {
    submitLoading.value = false
  }
}

async function handleToggle(row: ApiKeyRow, targetStatus: number) {
  statusLoadingId.value = row.id
  try {
    if (targetStatus === 1) {
      await disableApiKey(row.id)
      ElMessage.success('密钥已停用')
    } else {
      await enableApiKey(row.id)
      ElMessage.success('密钥已启用')
    }
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '操作失败，请重试')
  } finally {
    statusLoadingId.value = null
  }
}

async function handleDelete(row: ApiKeyRow) {
  try {
    await ElMessageBox.confirm(`确定删除密钥「${row.keyName}」吗？删除后使用该密钥的调用会立即失效。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    await deleteApiKey(row.id)
    ElMessage.success('密钥已删除')
    if (tableData.value.length === 1 && query.pageNum > 1) query.pageNum -= 1
    await loadList()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '删除失败，请重试')
  }
}

onMounted(() => {
  loadRoles()
  loadList()
})
</script>

<style scoped>
.secret-cell { display: flex; align-items: center; gap: 6px; }
.secret-text { font-family: var(--el-font-family-mono, monospace); font-size: 12px; word-break: break-all; }
.muted { color: var(--el-text-color-secondary); }
.expired { color: var(--el-color-danger); }
.field-hint { margin-top: 4px; font-size: 12px; color: var(--el-text-color-secondary); line-height: 1.5; }
.secret-box {
  margin-top: 16px;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--el-fill-color-light);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.secret-value { font-family: var(--el-font-family-mono, monospace); font-size: 13px; word-break: break-all; }
</style>
