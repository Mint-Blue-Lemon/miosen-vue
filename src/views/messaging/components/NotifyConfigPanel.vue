<script setup lang="ts">
import { runOnEnter } from '@/utils/keyboard'
import { validateForm } from '@/utils/form'
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { Delete, Edit, Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import DictSelect from '@/components/business/DictSelect.vue'
import DictTag from '@/components/business/DictTag.vue'
import {
  deleteNotifyConfig, deleteNotifyConfigVar, getNotifyConfigByCode, listNotifyChannelAccounts,
  listNotifyChannelTemplates, listNotifyConfigVars, pageNotifyConfigs, saveNotifyChannelTemplate,
  saveNotifyConfig, saveNotifyConfigVars, type NotifyChannel, type NotifyChannelAccount,
  type NotifyChannelTemplate, type NotifyConfig, type NotifyConfigVar,
} from '@/api/messaging/notifyMaintenance'

interface ConfigForm { id?: number; code: string; name: string; bizType: string; status: number; remark: string; version?: number }

const channels: Array<{ value: NotifyChannel; label: string }> = [
  { value: 'site', label: '站内信' }, { value: 'email', label: '邮件' }, { value: 'sms', label: '短信' },
]
const loading = shallowRef(false)
const saving = shallowRef(false)
const detailLoading = shallowRef(false)
const loadError = shallowRef('')
const detailError = shallowRef('')
const deletingConfigId = shallowRef<number>()
const deletingVariableId = shallowRef<number>()
const drawerVisible = shallowRef(false)
const activeChannel = shallowRef<NotifyChannel>('site')
const formRef = shallowRef<FormInstance>()
const rows = ref<NotifyConfig[]>([])
const total = shallowRef(0)
const variables = ref<NotifyConfigVar[]>([])
const accounts = ref<NotifyChannelAccount[]>([])
const query = reactive({ name: '', bizType: '', pageNum: 1, pageSize: 20 })
const form = reactive<ConfigForm>(emptyConfig())
const templates = reactive<Record<NotifyChannel, NotifyChannelTemplate>>({
  site: emptyTemplate('site'), email: emptyTemplate('email'), sms: emptyTemplate('sms'),
})
const rules: FormRules<ConfigForm> = {
  code: [{ required: true, message: '请输入通知编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入通知名称', trigger: 'blur' }],
}

let listRequestSequence = 0
let editorRequestSequence = 0

function normalizeEnabledStatus(value: unknown) {
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0
}
function emptyConfig(): ConfigForm { return { id: undefined, code: '', name: '', bizType: 'NOTIFICATION', status: 0, remark: '', version: undefined } }
function emptyTemplate(channel: NotifyChannel): NotifyChannelTemplate {
  return { id: undefined, configId: undefined, channel, channelAccountId: undefined, status: channel === 'site' ? 0 : 1, titleTemplate: '', contentTemplate: '', providerTemplateCode: '', providerSignName: '', providerParamsTemplate: '', remark: '', version: undefined }
}
function accountOptions(channel: NotifyChannel) { return accounts.value.filter(item => item.channel === channel && normalizeEnabledStatus(item.status) === 0) }
const currentTemplate = computed(() => templates[activeChannel.value])
function formatCode(value: string) { return value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_') }

async function loadRows() {
  const requestSequence = ++listRequestSequence
  loading.value = true
  loadError.value = ''
  try {
    const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== ''))
    const page = (await pageNotifyConfigs(params)).data
    const rawRows = Array.isArray(page) ? page : page?.records
    if (requestSequence !== listRequestSequence) return
    rows.value = (Array.isArray(rawRows) ? rawRows : []).map((row: any) => ({ ...row, status: normalizeEnabledStatus(row.status) }))
    total.value = Number(page?.total) || (Array.isArray(page) ? rows.value.length : 0)
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      rows.value = []
      total.value = 0
      loadError.value = error instanceof Error && error.message ? error.message : '通知配置加载失败，请重试'
    }
  } finally { if (requestSequence === listRequestSequence) loading.value = false }
}
function search() { query.pageNum = 1; loadRows() }
function reset() { Object.assign(query, { name: '', bizType: '', pageNum: 1, pageSize: 20 }); loadRows() }

function resetEditor(config?: NotifyConfig) {
  editorRequestSequence++
  Object.assign(form, emptyConfig(), config ? { ...config, remark: config.remark || '' } : {})
  form.status = normalizeEnabledStatus(form.status)
  variables.value = []
  for (const { value } of channels) Object.assign(templates[value], emptyTemplate(value))
  activeChannel.value = 'site'
}

async function openCreate() {
  if (saving.value || detailLoading.value) return
  resetEditor()
  const requestSequence = editorRequestSequence
  try {
    const data = (await listNotifyChannelAccounts()).data as unknown
    if (requestSequence !== editorRequestSequence) return
    accounts.value = Array.isArray(data) ? data : []
    drawerVisible.value = true
  } catch (error) {
    if (requestSequence === editorRequestSequence) ElMessage.error(error instanceof Error ? error.message : '通知账户加载失败，请重试')
  }
}

async function openEdit(config: NotifyConfig) {
  resetEditor(config)
  const requestSequence = editorRequestSequence
  drawerVisible.value = true
  detailLoading.value = true
  detailError.value = ''
  try {
    const [varRes, templateRes, accountRes] = await Promise.all([
      listNotifyConfigVars(config.id), listNotifyChannelTemplates(config.id), listNotifyChannelAccounts(),
    ])
    if (requestSequence !== editorRequestSequence) return
    variables.value = (Array.isArray(varRes.data) ? varRes.data : []).map((item: any) => ({
      ...item,
      id: item.id == null ? undefined : Number(item.id),
      required: normalizeEnabledStatus(item.required),
      sortOrder: Number(item.sortOrder) || 0,
      varName: String(item.varName || ''),
      varCode: String(item.varCode || ''),
    }))
    for (const item of (Array.isArray(templateRes.data) ? templateRes.data : []) as NotifyChannelTemplate[]) {
      if (item.channel in templates) Object.assign(templates[item.channel], emptyTemplate(item.channel), {
        ...item,
        status: normalizeEnabledStatus(item.status),
        channelAccountId: item.channelAccountId == null ? undefined : Number(item.channelAccountId),
      })
    }
    accounts.value = Array.isArray(accountRes.data) ? accountRes.data : []
  } catch (error) {
    if (requestSequence === editorRequestSequence) {
      detailError.value = error instanceof Error && error.message ? error.message : '通知详情加载失败，请重试'
      ElMessage.error(detailError.value)
    }
  } finally { if (requestSequence === editorRequestSequence) detailLoading.value = false }
}

function addVariable() {
  variables.value.push({ varName: '', varCode: '', dataType: 'STRING', exampleValue: '', required: 1, sortOrder: variables.value.length + 1, remark: '' })
}

async function removeVariable(index: number, variable: NotifyConfigVar) {
  if (deletingVariableId.value || saving.value) return
  try {
    if (variable.id) {
      await ElMessageBox.confirm(`确认删除变量“${variable.varCode || variable.varName}”？`, '删除模板变量', { type: 'warning' })
      deletingVariableId.value = variable.id
      await deleteNotifyConfigVar(variable.id)
    }
    variables.value.splice(index, 1)
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '变量删除失败，请重试')
  } finally {
    deletingVariableId.value = undefined
  }
}

function validateDetails() {
  const codes = variables.value.map(item => item.varCode.trim()).filter(Boolean)
  if (variables.value.some(item => !item.varName.trim() || !item.varCode.trim())) { ElMessage.warning('变量名称和变量编码不能为空'); return false }
  if (new Set(codes).size !== codes.length) { ElMessage.warning('变量编码不能重复'); return false }
  for (const { value, label } of channels) {
    const template = templates[value]
    if (normalizeEnabledStatus(template.status) === 0 && (!template.titleTemplate?.trim() || !template.contentTemplate?.trim())) {
      ElMessage.warning(`请完整填写${label}模板`); activeChannel.value = value; return false
    }
    if (value === 'sms' && normalizeEnabledStatus(template.status) === 0 && !template.providerTemplateCode?.trim()) {
      ElMessage.warning('启用短信模板前必须填写供应商模板编码'); activeChannel.value = value; return false
    }
  }
  return true
}

async function saveAll() {
  if (saving.value) return
  const valid = await validateForm(formRef.value)
  if (!valid) return
  form.code = formatCode(form.code)
  if (!validateDetails()) return
  saving.value = true
  try {
    await saveNotifyConfig({ ...form, status: normalizeEnabledStatus(form.status) })
    let configId = form.id
    if (!configId) {
      const saved = (await getNotifyConfigByCode(form.code)).data as NotifyConfig
      configId = saved?.id
      if (!configId) throw new Error('通知配置已保存，但未能读取配置 ID')
      form.id = configId
      form.version = saved.version
    }
    if (variables.value.length) {
      await saveNotifyConfigVars(configId, variables.value.map((item, index) => ({ ...item, configId, varCode: item.varCode.trim(), sortOrder: index + 1 })))
    }
    for (const { value } of channels) {
      const template = templates[value]
      if (template.id || template.titleTemplate?.trim() || template.contentTemplate?.trim()) {
      await saveNotifyChannelTemplate({ ...template, configId, channel: value, status: normalizeEnabledStatus(template.status), channelAccountId: value === 'site' ? undefined : template.channelAccountId })
      }
    }
    ElMessage.success('通知配置已保存')
    drawerVisible.value = false
    await loadRows()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '通知配置保存失败，请重试')
  } finally { saving.value = false }
}

async function removeConfig(config: NotifyConfig) {
  if (deletingConfigId.value || saving.value) return
  try {
    await ElMessageBox.confirm(`确认删除通知配置“${config.name}”？`, '删除通知配置', { type: 'warning' })
  } catch { return }
  deletingConfigId.value = config.id
  try {
    await deleteNotifyConfig(config.id)
    ElMessage.success('通知配置已删除')
    await loadRows()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '通知配置删除失败，请重试')
  } finally {
    deletingConfigId.value = undefined
  }
}

onMounted(loadRows)
</script>

<template>
  <section class="panel">
    <el-alert v-if="loadError" class="page-alert" :title="loadError" type="warning" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="loadRows">重新加载</el-button></template>
    </el-alert>
    <div class="toolbar">
      <div class="filters">
        <el-input v-model="query.name" clearable placeholder="通知名称" style="width: 210px" @keydown.enter="runOnEnter($event, search)" />
        <DictSelect v-model="query.bizType" type="notify_business_type" clearable placeholder="全部业务类型" width="190px" />
        <el-button type="primary" @click="search">查询</el-button>
        <el-button :icon="Refresh" @click="reset">重置</el-button>
      </div>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增通知</el-button>
    </div>

    <el-table v-loading="loading" :data="rows" row-key="id" empty-text="暂无通知配置">
      <el-table-column prop="code" label="通知编码" min-width="210"><template #default="scope"><code>{{ scope.row.code }}</code></template></el-table-column>
      <el-table-column prop="name" label="通知名称" min-width="170" />
      <el-table-column prop="bizType" label="业务类型" min-width="170"><template #default="scope"><DictTag type="notify_business_type" :value="scope.row.bizType" /></template></el-table-column>
      <el-table-column label="状态" width="90" align="center"><template #default="scope"><el-tag :type="scope.row.status === 0 ? 'success' : 'info'">{{ scope.row.status === 0 ? '启用' : '停用' }}</el-tag></template></el-table-column>
      <el-table-column prop="remark" label="说明" min-width="220" show-overflow-tooltip />
      <el-table-column label="操作" width="110" fixed="right" align="center">
        <template #default="scope">
          <div class="table-actions">
          <el-tooltip content="编辑"><el-button circle link type="primary" :icon="Edit" :disabled="Boolean(deletingConfigId || saving)" :aria-label="`编辑通知配置 ${scope.row.name}`" @click="openEdit(scope.row)" /></el-tooltip>
          <el-tooltip content="删除"><el-button circle link type="danger" :icon="Delete" :loading="deletingConfigId === scope.row.id" :disabled="Boolean(deletingConfigId || saving)" :aria-label="`删除通知配置 ${scope.row.name}`" @click="removeConfig(scope.row)" /></el-tooltip>
          </div>
        </template>
      </el-table-column>
    </el-table>
    <div class="pagination"><AppPagination v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @current-change="loadRows" @size-change="search" /></div>

    <el-drawer :close-on-click-modal="false" :close-on-press-escape="!saving" :show-close="!saving" v-model="drawerVisible" :title="form.id ? '编辑通知配置' : '新增通知配置'" size="min(900px, 94vw)" destroy-on-close>
      <div v-loading="detailLoading" class="editor">
        <el-alert v-if="detailError" class="page-alert" :title="detailError" type="warning" show-icon :closable="false">
          <template #default><el-button link type="primary" @click="form.id ? openEdit({ ...form, id: form.id, name: form.name } as NotifyConfig) : openCreate()">重新加载</el-button></template>
        </el-alert>
        <el-form :disabled="saving" @submit.prevent ref="formRef" :model="form" :rules="rules" label-width="100px" class="config-form">
          <el-form-item label="通知编码" prop="code"><el-input v-model="form.code" :disabled="Boolean(form.id)" @blur="form.code = formatCode(form.code)" /></el-form-item>
          <el-form-item label="通知名称" prop="name"><el-input v-model="form.name" /></el-form-item>
          <el-form-item label="业务类型"><DictSelect v-model="form.bizType" type="notify_business_type" /></el-form-item>
          <el-form-item label="启用状态"><el-switch v-model="form.status" :active-value="0" :inactive-value="1" /></el-form-item>
          <el-form-item label="说明" class="wide"><el-input v-model="form.remark" type="textarea" :rows="2" maxlength="500" show-word-limit /></el-form-item>
        </el-form>

        <el-divider content-position="left">模板变量</el-divider>
        <div class="section-toolbar"><el-button :icon="Plus" @click="addVariable">新增变量</el-button></div>
          <el-table :data="variables" row-key="id" border empty-text="暂无模板变量">
          <el-table-column label="变量名称" min-width="130"><template #default="scope"><el-input v-model="scope.row.varName" /></template></el-table-column>
          <el-table-column label="变量编码" min-width="150"><template #default="scope"><el-input v-model="scope.row.varCode"><template #prepend>$&#123;</template><template #append>&#125;</template></el-input></template></el-table-column>
          <el-table-column label="类型" width="150"><template #default="scope"><DictSelect v-model="scope.row.dataType" type="notify_variable_data_type" size="small" /></template></el-table-column>
          <el-table-column label="示例值" min-width="150"><template #default="scope"><el-input v-model="scope.row.exampleValue" /></template></el-table-column>
          <el-table-column label="必填" width="75" align="center"><template #default="scope"><el-checkbox v-model="scope.row.required" :true-value="1" :false-value="0" /></template></el-table-column>
          <el-table-column label="操作" width="70" align="center"><template #default="scope"><el-tooltip content="删除变量"><el-button circle link type="danger" :icon="Delete" :loading="deletingVariableId === scope.row.id" :disabled="Boolean(deletingVariableId || saving)" :aria-label="`删除变量 ${scope.row.varName || scope.$index + 1}`" @click="removeVariable(scope.$index, scope.row)" /></el-tooltip></template></el-table-column>
        </el-table>

        <el-divider content-position="left">渠道模板</el-divider>
        <el-tabs v-model="activeChannel">
          <el-tab-pane v-for="channel in channels" :key="channel.value" :label="channel.label" :name="channel.value" />
        </el-tabs>
        <el-form :disabled="saving" @submit.prevent :model="currentTemplate" label-width="120px">
          <el-form-item label="启用状态"><el-switch v-model="currentTemplate.status" :active-value="0" :inactive-value="1" /></el-form-item>
          <el-form-item v-if="activeChannel !== 'site'" label="渠道账户">
            <el-select v-model="currentTemplate.channelAccountId" clearable placeholder="使用默认可用账户" style="width: 100%"><el-option v-for="account in accountOptions(activeChannel)" :key="account.id" :label="account.name" :value="account.id" /></el-select>
          </el-form-item>
          <el-form-item label="标题模板"><el-input v-model="currentTemplate.titleTemplate" /></el-form-item>
          <el-form-item label="内容模板"><el-input v-model="currentTemplate.contentTemplate" type="textarea" :rows="5" /></el-form-item>
          <template v-if="activeChannel === 'sms'">
            <el-form-item label="供应商模板编码"><el-input v-model="currentTemplate.providerTemplateCode" /></el-form-item>
            <el-form-item label="短信签名"><el-input v-model="currentTemplate.providerSignName" /></el-form-item>
            <el-form-item label="供应商参数"><el-input v-model="currentTemplate.providerParamsTemplate" type="textarea" :rows="4" /></el-form-item>
          </template>
          <el-form-item label="备注"><el-input v-model="currentTemplate.remark" type="textarea" :rows="2" /></el-form-item>
        </el-form>
      </div>
      <template #footer><el-button :disabled="saving" @click="drawerVisible = false">取消</el-button><el-button type="primary" :loading="saving" :disabled="saving || detailLoading" @click="saveAll">保存全部</el-button></template>
    </el-drawer>
  </section>
</template>

<style scoped>
.panel { min-height: 360px; }
.toolbar, .filters, .section-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; min-width: 0; }
.toolbar { justify-content: space-between; margin-bottom: 16px; }
.filters { flex: 1 1 480px; }
.filters > * { max-width: 100%; }
.filters .el-button + .el-button { margin-left: 0; }
.section-toolbar { justify-content: flex-end; margin-bottom: 10px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.config-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 14px; }
.config-form .wide { grid-column: 1 / -1; }
code { color: var(--el-text-color-secondary); }
@media (max-width: 760px) { .config-form { grid-template-columns: 1fr; } .config-form .wide { grid-column: auto; } }
</style>
