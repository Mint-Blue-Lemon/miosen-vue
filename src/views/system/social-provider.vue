<template>
  <div class="social-provider-page">
    <el-card shadow="hover">
      <template #header>
        <div class="page-header">
          <span>第三方登录平台管理</span>
          <el-button type="primary" :disabled="Boolean(togglingProviderType) || saving" @click="openDialog()">新增登录平台</el-button>
        </div>
      </template>

      <el-alert v-if="loadError" class="page-alert" :title="loadError" type="error" show-icon :closable="false">
        <template #default><el-button link type="primary" @click="loadProviderList">重新加载</el-button></template>
      </el-alert>

      <el-table v-loading="listLoading" :data="providerList" border>
        <el-table-column prop="providerName" label="名称" min-width="120" />
        <el-table-column prop="providerType" label="类型" min-width="140"><template #default="scope"><DictTag type="sys_social_provider_type" :value="scope.row.providerType" /></template></el-table-column>
        <el-table-column prop="protocolType" label="协议" min-width="100"><template #default="scope"><DictTag type="sys_social_protocol_type" :value="scope.row.protocolType" /></template></el-table-column>
        <el-table-column prop="redirectUri" label="回调地址" min-width="260" show-overflow-tooltip />
        <el-table-column prop="sortNum" label="排序" width="80" />
        <el-table-column label="状态" width="120">
          <template #default="{ row }">
            <el-switch
              :model-value="isEnabledStatus(row.status)"
              :loading="togglingProviderType === row.providerType"
              :disabled="Boolean(togglingProviderType) || saving || listLoading"
              @change="handleToggle(row)"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :disabled="Boolean(togglingProviderType) || saving" @click="openDialog(row)">编辑</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog :close-on-click-modal="false" :close-on-press-escape="!saving" :show-close="!saving" v-model="dialogVisible" :title="form.id ? '编辑登录平台' : '新增登录平台'" width="min(720px, 94vw)">
      <el-form :disabled="saving" @submit.prevent ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-row :gutter="16">
          <el-col :xs="24" :sm="12">
            <el-form-item label="Provider 类型" prop="providerType">
              <DictSelect v-model="form.providerType" type="sys_social_provider_type" filterable :disabled="Boolean(form.id)" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item label="Provider 名称" prop="providerName">
              <el-input v-model="form.providerName" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item label="协议类型" prop="protocolType">
              <DictSelect v-model="form.protocolType" type="sys_social_protocol_type" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item label="状态">
              <el-switch v-model="statusSwitch" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item label="Client ID" prop="clientId">
              <el-input v-model="form.clientId" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item label="Client Secret" prop="clientSecret">
              <el-input v-model="form.clientSecret" show-password :placeholder="form.id ? '留空表示沿用原密钥' : '请输入 Client Secret'" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="Authorize URL">
              <el-input v-model="form.authorizeUrl" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="Token URL">
              <el-input v-model="form.tokenUrl" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="Userinfo URL">
              <el-input v-model="form.userinfoUrl" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="Scope">
              <el-input v-model="form.scope" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="Redirect URI">
              <el-input v-model="form.redirectUri" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="Extra Config">
              <el-input v-model="form.extraConfig" type="textarea" :rows="4" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import DictSelect from '@/components/business/DictSelect.vue'
import DictTag from '@/components/business/DictTag.vue'
import {
  getSocialProviderConfigs,
  saveSocialProviderConfig,
  toggleSocialProviderStatus,
  type SocialProviderConfigItem,
} from '@/api/management/socialProvider'

const formRef = ref<FormInstance>()
const dialogVisible = shallowRef(false)
const saving = shallowRef(false)
const listLoading = shallowRef(false)
const providerList = shallowRef<SocialProviderConfigItem[]>([])
const statusSwitch = shallowRef(true)
const loadError = shallowRef('')
const togglingProviderType = shallowRef('')

const providerPresets: Record<string, { name: string; protocol: string }> = {
  GITHUB: { name: 'GitHub', protocol: 'OAUTH2' },
  GITEE: { name: 'Gitee', protocol: 'OAUTH2' },
  GITLAB: { name: 'GitLab', protocol: 'OAUTH2' },
  GOOGLE: { name: 'Google', protocol: 'OIDC' },
  WECHAT_OPEN: { name: '微信开放平台', protocol: 'OAUTH2' },
  WECOM: { name: '企业微信', protocol: 'OAUTH2' },
  DINGTALK: { name: '钉钉', protocol: 'OAUTH2' },
  FEISHU: { name: '飞书', protocol: 'OAUTH2' },
  ALIPAY: { name: '支付宝', protocol: 'OAUTH2' },
  OIDC_GENERIC: { name: '通用 OIDC', protocol: 'OIDC' },
  LDAP: { name: 'LDAP', protocol: 'LDAP' },
  SAML: { name: 'SAML', protocol: 'SAML' },
}

const form = reactive<SocialProviderConfigItem>({
  providerType: '',
  providerName: '',
  protocolType: 'OAUTH2',
  clientId: '',
  clientSecret: '',
  authorizeUrl: '',
  tokenUrl: '',
  userinfoUrl: '',
  scope: '',
  redirectUri: '',
  extraConfig: '{}',
  status: 1,
  sortNum: 0,
})

const rules: FormRules = {
  providerType: [{ required: true, message: '请选择 Provider 类型', trigger: 'change' }],
  providerName: [{ required: true, message: '请输入 Provider 名称', trigger: 'blur' }],
  clientId: [{ required: true, message: '请输入 Client ID', trigger: 'blur' }],
  clientSecret: [{ validator: (_rule, value, callback) => {
    if (!form.id && !String(value || '').trim()) {
      callback(new Error('请输入 Client Secret'))
      return
    }
    callback()
  }, trigger: 'blur' }],
}

function isEnabledStatus(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true' || value === 'TRUE' || value === 'ENABLED'
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

watch(() => form.providerType, (providerType, previousType) => {
  const preset = providerPresets[providerType]
  if (!preset) return
  const previousDefaultName = providerPresets[previousType]?.name
  if (!form.providerName || form.providerName === previousDefaultName) form.providerName = preset.name
  form.protocolType = preset.protocol
})

function resetForm() {
  form.id = undefined
  form.providerType = ''
  form.providerName = ''
  form.protocolType = 'OAUTH2'
  form.clientId = ''
  form.clientSecret = ''
  form.authorizeUrl = ''
  form.tokenUrl = ''
  form.userinfoUrl = ''
  form.scope = ''
  form.redirectUri = ''
  form.extraConfig = '{}'
  form.status = 1
  form.sortNum = 0
  form.version = undefined
  statusSwitch.value = true
}

function openDialog(row?: SocialProviderConfigItem) {
  resetForm()
  if (row) {
    Object.assign(form, {
      id: row.id,
      providerType: String(row.providerType ?? ''),
      providerName: String(row.providerName ?? ''),
      protocolType: String(row.protocolType ?? 'OAUTH2'),
      clientId: String(row.clientId ?? ''),
      // 密钥只允许在表单中重新输入，不能回显或把脱敏值再次保存。
      clientSecret: '',
      authorizeUrl: String(row.authorizeUrl ?? ''),
      tokenUrl: String(row.tokenUrl ?? ''),
      userinfoUrl: String(row.userinfoUrl ?? ''),
      scope: String(row.scope ?? ''),
      redirectUri: String(row.redirectUri ?? ''),
      extraConfig: String(row.extraConfig ?? '{}'),
      status: isEnabledStatus(row.status) ? 1 : 0,
      sortNum: toFiniteNumber(row.sortNum),
      version: row.version,
    })
    statusSwitch.value = isEnabledStatus(row.status)
  }
  dialogVisible.value = true
}

async function loadProviderList() {
  listLoading.value = true
  loadError.value = ''
  try {
    const res = await getSocialProviderConfigs()
    providerList.value = Array.isArray(res.data) ? res.data : []
  } catch (error) {
    providerList.value = []
    loadError.value = error instanceof Error && error.message ? error.message : '第三方登录平台加载失败，请重试'
  } finally {
    listLoading.value = false
  }
}

async function handleSave() {
  if (saving.value || togglingProviderType.value) return
  const valid = await validateForm(formRef.value)
  if (!valid) return
  saving.value = true
  try {
    await saveSocialProviderConfig({
      ...form,
      status: statusSwitch.value ? 1 : 0,
    })
    ElMessage.success('保存成功')
    dialogVisible.value = false
    await loadProviderList()
  } catch (error: any) {
    ElMessage.error(error?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function handleToggle(row: SocialProviderConfigItem) {
  if (saving.value || listLoading.value || togglingProviderType.value || row.id == null) return
  togglingProviderType.value = String(row.providerType || row.id)
  try {
    await toggleSocialProviderStatus(row.id, isEnabledStatus(row.status) ? 0 : 1)
    ElMessage.success('状态更新成功')
    await loadProviderList()
  } catch (error: any) {
    ElMessage.error(error?.message || '状态更新失败')
  } finally {
    togglingProviderType.value = ''
  }
}

onMounted(() => {
  void loadProviderList()
})
</script>

<style scoped>
.social-provider-page {
  padding: 16px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
</style>
