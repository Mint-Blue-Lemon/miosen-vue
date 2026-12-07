<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { Connection, Delete, Edit, Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  deleteNotifyChannelAccount, listNotifyChannelAccounts, saveNotifyChannelAccount,
  testNotifyChannelAccount, type NotifyChannelAccount,
} from '@/api/messaging/notifyMaintenance'

interface AccountForm {
  id?: number
  name: string
  channel: 'email' | 'sms'
  provider: 'smtp' | 'aliyun'
  status: number
  isDefault: number
  host: string
  port: number
  username: string
  secret: string
  senderAddress: string
  regionId: string
  accessKeyId: string
  signName: string
  sslEnabled: number
  starttlsEnabled: number
  description: string
  version?: number
}

const loading = shallowRef(false)
const saving = shallowRef(false)
const testing = shallowRef(false)
const deletingId = shallowRef<number>()
const accounts = ref<NotifyChannelAccount[]>([])
const loadError = shallowRef('')
const channelFilter = shallowRef('')
const drawerVisible = shallowRef(false)
const testVisible = shallowRef(false)
const formRef = shallowRef<FormInstance>()
const selectedAccount = shallowRef<NotifyChannelAccount>()
let listRequestSequence = 0

const actionBusy = computed(() => saving.value || testing.value || deletingId.value != null)

const form = reactive<AccountForm>(emptyForm())
const testForm = reactive({ recipient: '', title: '', content: '', providerTemplateCode: '', providerSignName: '', providerParams: '' })

const rules: FormRules<AccountForm> = {
  name: [{ required: true, message: '请输入账户名称', trigger: 'blur' }],
  channel: [{ required: true, message: '请选择渠道', trigger: 'change' }],
}

function emptyForm(): AccountForm {
  return {
    name: '', channel: 'email', provider: 'smtp', status: 0, isDefault: 0, host: '', port: 465,
    username: '', secret: '', senderAddress: '', regionId: 'cn-hangzhou', accessKeyId: '', signName: '',
    sslEnabled: 1, starttlsEnabled: 0, description: '',
  }
}

function assignForm(value: AccountForm) { Object.assign(form, emptyForm(), value) }
function normalizeEnabledStatus(value: unknown) {
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0
}
function normalizeAccount(value: unknown): NotifyChannelAccount | null {
  if (!value || typeof value !== 'object') return null
  const account = value as any
  if (account.id == null) return null
  return {
    ...account,
    id: Number(account.id),
    status: normalizeEnabledStatus(account.status),
    isDefault: normalizeEnabledStatus(account.isDefault),
    sslEnabled: normalizeEnabledStatus(account.sslEnabled),
    starttlsEnabled: normalizeEnabledStatus(account.starttlsEnabled),
    secretConfigured: Boolean(account.secretConfigured),
  }
}
function formatDate(value?: string) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
function channelLabel(channel: string) { return channel === 'email' ? '邮件' : '短信' }

async function loadAccounts() {
  const requestSequence = ++listRequestSequence
  loading.value = true
  loadError.value = ''
  try {
    const data = (await listNotifyChannelAccounts(channelFilter.value || undefined)).data as unknown
    if (requestSequence !== listRequestSequence) return
    accounts.value = (Array.isArray(data) ? data : []).map(normalizeAccount).filter((account): account is NotifyChannelAccount => account !== null)
  } catch (error) {
    if (requestSequence === listRequestSequence) {
      accounts.value = []
      loadError.value = error instanceof Error && error.message ? error.message : '渠道账户加载失败，请重试'
    }
  } finally {
    if (requestSequence === listRequestSequence) loading.value = false
  }
}

function openCreate() {
  assignForm(emptyForm())
  drawerVisible.value = true
}

function openEdit(account: NotifyChannelAccount) {
  assignForm({
    id: account.id, name: account.name, channel: account.channel, provider: account.provider, status: normalizeEnabledStatus(account.status),
    isDefault: normalizeEnabledStatus(account.isDefault), host: account.host || '', port: account.port || 465, username: '', secret: '',
    senderAddress: account.senderAddress || '', regionId: account.regionId || 'cn-hangzhou', accessKeyId: '',
    signName: account.signName || '', sslEnabled: account.sslEnabled ?? 0, starttlsEnabled: account.starttlsEnabled ?? 0,
    description: account.description || '', version: account.version,
  })
  drawerVisible.value = true
}

function handleChannelChange(channel: 'email' | 'sms') {
  form.provider = channel === 'email' ? 'smtp' : 'aliyun'
}

async function saveAccount() {
  if (actionBusy.value) return
  const valid = await validateForm(formRef.value)
  if (!valid) return
  if (form.channel === 'email' && (!form.host || !form.port || (!form.id && !form.username) || !form.senderAddress)) {
    ElMessage.warning('请完整填写 SMTP 服务器、端口、用户名和发件地址')
    return
  }
  if (form.channel === 'sms' && !form.id && !form.accessKeyId) {
    ElMessage.warning('请输入 AccessKey ID')
    return
  }
  if (!form.id && !form.secret) {
    ElMessage.warning('新增账户必须填写密码或 AccessKey Secret')
    return
  }
  saving.value = true
  try {
    await saveNotifyChannelAccount({ ...form, status: normalizeEnabledStatus(form.status), isDefault: normalizeEnabledStatus(form.isDefault) })
    ElMessage.success('渠道账户已保存')
    drawerVisible.value = false
    await loadAccounts()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '渠道账户保存失败，请重试')
  } finally { saving.value = false }
}

async function removeAccount(account: NotifyChannelAccount) {
  if (actionBusy.value || deletingId.value != null) return
  try {
    await ElMessageBox.confirm(`确认删除渠道账户“${account.name}”？`, '删除渠道账户', { type: 'warning' })
    deletingId.value = account.id
    await deleteNotifyChannelAccount(account.id)
    ElMessage.success('渠道账户已删除')
    await loadAccounts()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '渠道账户删除失败，请重试')
  } finally {
    if (deletingId.value === account.id) deletingId.value = undefined
  }
}

function openTest(account: NotifyChannelAccount) {
  selectedAccount.value = account
  Object.assign(testForm, { recipient: '', title: '', content: '', providerTemplateCode: '', providerSignName: account.signName || '', providerParams: '' })
  testVisible.value = true
}

async function sendTest() {
  if (actionBusy.value) return
  if (!selectedAccount.value || !testForm.recipient.trim()) {
    ElMessage.warning('请输入接收人')
    return
  }
  testing.value = true
  try {
    const result = (await testNotifyChannelAccount(selectedAccount.value.id, { ...testForm })).data
    if (result?.success) {
      ElMessage.success(`测试发送成功${result.providerRequestId ? `，RequestId: ${result.providerRequestId}` : ''}`)
      testVisible.value = false
    } else {
      ElMessage.error(`测试发送失败：${result?.code || 'UNKNOWN'} ${result?.message || ''}`)
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '测试发送失败，请重试')
  } finally { testing.value = false }
}

onMounted(loadAccounts)
</script>

<template>
  <section class="panel">
    <el-alert v-if="loadError" class="panel-alert" :title="loadError" type="error" show-icon :closable="false">
      <template #default><el-button link type="primary" @click="loadAccounts">重新加载</el-button></template>
    </el-alert>
    <div class="toolbar">
      <div class="filters">
        <el-select v-model="channelFilter" clearable placeholder="全部渠道" style="width: 150px" @change="loadAccounts">
          <el-option label="邮件" value="email" />
          <el-option label="短信" value="sms" />
        </el-select>
        <el-button :icon="Refresh" :loading="loading" @click="loadAccounts">刷新</el-button>
      </div>
      <el-button type="primary" :icon="Plus" :disabled="actionBusy" @click="openCreate">新增账户</el-button>
    </div>

    <el-table v-loading="loading" :data="accounts" row-key="id">
      <el-table-column prop="name" label="账户名称" min-width="160" />
      <el-table-column label="渠道" width="90" align="center"><template #default="scope"><el-tag>{{ channelLabel(scope.row.channel) }}</el-tag></template></el-table-column>
      <el-table-column prop="provider" label="供应商" width="110" />
      <el-table-column label="连接标识" min-width="220" show-overflow-tooltip>
        <template #default="scope">{{ scope.row.channel === 'email' ? (scope.row.host || '-') : (scope.row.accessKeyId || '-') }}</template>
      </el-table-column>
      <el-table-column label="默认" width="80" align="center"><template #default="scope"><el-tag :type="scope.row.isDefault === 1 ? 'success' : 'info'">{{ scope.row.isDefault === 1 ? '是' : '否' }}</el-tag></template></el-table-column>
      <el-table-column label="状态" width="90" align="center"><template #default="scope"><el-tag :type="scope.row.status === 0 ? 'success' : 'info'">{{ scope.row.status === 0 ? '启用' : '停用' }}</el-tag></template></el-table-column>
      <el-table-column label="密钥" width="90" align="center"><template #default="scope"><el-tag :type="scope.row.secretConfigured ? 'success' : 'danger'">{{ scope.row.secretConfigured ? '已配置' : '未配置' }}</el-tag></template></el-table-column>
      <el-table-column label="更新时间" width="180"><template #default="scope">{{ formatDate(scope.row.updateTime) }}</template></el-table-column>
      <el-table-column label="操作" width="150" fixed="right" align="center">
        <template #default="scope">
          <div class="table-actions">
          <el-tooltip content="测试发送"><el-button circle link type="success" :icon="Connection" :aria-label="`测试渠道账户 ${scope.row.name}`" :disabled="scope.row.status !== 0 || actionBusy" @click="openTest(scope.row)" /></el-tooltip>
          <el-tooltip content="编辑"><el-button circle link type="primary" :icon="Edit" :aria-label="`编辑渠道账户 ${scope.row.name}`" :disabled="actionBusy" @click="openEdit(scope.row)" /></el-tooltip>
          <el-tooltip content="删除"><el-button circle link type="danger" :icon="Delete" :aria-label="`删除渠道账户 ${scope.row.name}`" :disabled="actionBusy" :loading="deletingId === scope.row.id" @click="removeAccount(scope.row)" /></el-tooltip>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <el-drawer :close-on-click-modal="false" :close-on-press-escape="!saving" :show-close="!saving" v-model="drawerVisible" :title="form.id ? '编辑渠道账户' : '新增渠道账户'" size="min(560px, 94vw)" destroy-on-close>
      <el-form :disabled="saving" @submit.prevent ref="formRef" :model="form" :rules="rules" label-width="120px">
        <el-form-item label="账户名称" prop="name"><el-input v-model="form.name" maxlength="100" /></el-form-item>
        <el-form-item label="渠道" prop="channel"><el-segmented v-model="form.channel" :options="[{ label: '邮件', value: 'email' }, { label: '短信', value: 'sms' }]" :disabled="Boolean(form.id)" @change="handleChannelChange" /></el-form-item>
        <el-form-item label="供应商"><el-input v-model="form.provider" disabled /></el-form-item>
        <template v-if="form.channel === 'email'">
          <el-form-item label="SMTP 服务器"><el-input v-model="form.host" /></el-form-item>
          <el-form-item label="SMTP 端口"><el-input-number v-model="form.port" :min="1" :max="65535" controls-position="right" /></el-form-item>
          <el-form-item label="用户名"><el-input v-model="form.username" :placeholder="form.id ? '留空保持原用户名' : ''" /></el-form-item>
          <el-form-item label="发件地址"><el-input v-model="form.senderAddress" /></el-form-item>
          <el-form-item label="SSL"><el-switch v-model="form.sslEnabled" :active-value="1" :inactive-value="0" /></el-form-item>
          <el-form-item label="STARTTLS"><el-switch v-model="form.starttlsEnabled" :active-value="1" :inactive-value="0" /></el-form-item>
        </template>
        <template v-else>
          <el-form-item label="Region"><el-input v-model="form.regionId" /></el-form-item>
          <el-form-item label="AccessKey ID"><el-input v-model="form.accessKeyId" :placeholder="form.id ? '留空保持原 AccessKey ID' : ''" /></el-form-item>
          <el-form-item label="短信签名"><el-input v-model="form.signName" /></el-form-item>
        </template>
        <el-form-item :label="form.channel === 'email' ? 'SMTP 密码' : 'AccessKey Secret'"><el-input v-model="form.secret" type="password" show-password :placeholder="form.id ? '留空保持原密钥' : ''" /></el-form-item>
        <el-form-item label="默认账户"><el-switch v-model="form.isDefault" :active-value="1" :inactive-value="0" /></el-form-item>
        <el-form-item label="启用状态"><el-switch v-model="form.status" :active-value="0" :inactive-value="1" /></el-form-item>
        <el-form-item label="说明"><el-input v-model="form.description" type="textarea" :rows="3" maxlength="500" show-word-limit /></el-form-item>
      </el-form>
      <template #footer><el-button :disabled="saving" @click="drawerVisible = false">取消</el-button><el-button type="primary" :loading="saving" @click="saveAccount">保存</el-button></template>
    </el-drawer>

    <el-dialog :close-on-click-modal="false" :close-on-press-escape="!testing" :show-close="!testing" v-model="testVisible" :title="`测试发送 - ${selectedAccount?.name || ''}`" width="min(560px, 94vw)" destroy-on-close>
      <el-form :disabled="testing" @submit.prevent :model="testForm" label-width="110px">
        <el-form-item :label="selectedAccount?.channel === 'email' ? '收件邮箱' : '接收手机号'" required><el-input v-model="testForm.recipient" name="recipient" :type="selectedAccount?.channel === 'email' ? 'email' : 'tel'" :inputmode="selectedAccount?.channel === 'email' ? 'email' : 'tel'" autocomplete="off" /></el-form-item>
        <el-form-item v-if="selectedAccount?.channel === 'email'" label="邮件标题"><el-input v-model="testForm.title" /></el-form-item>
        <el-form-item label="消息内容"><el-input v-model="testForm.content" type="textarea" :rows="3" /></el-form-item>
        <template v-if="selectedAccount?.channel === 'sms'">
          <el-form-item label="模板编码"><el-input v-model="testForm.providerTemplateCode" /></el-form-item>
          <el-form-item label="短信签名"><el-input v-model="testForm.providerSignName" /></el-form-item>
          <el-form-item label="模板参数"><el-input v-model="testForm.providerParams" type="textarea" :rows="3" placeholder='{"code":"123456"}' /></el-form-item>
        </template>
      </el-form>
      <template #footer><el-button :disabled="testing" @click="testVisible = false">取消</el-button><el-button type="primary" :loading="testing" @click="sendTest">发送测试</el-button></template>
    </el-dialog>
  </section>
</template>

<style scoped>
.panel { min-height: 360px; }
.toolbar, .filters { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; min-width: 0; }
.toolbar { justify-content: space-between; margin-bottom: 16px; }
.filters > * { max-width: 100%; }
</style>
