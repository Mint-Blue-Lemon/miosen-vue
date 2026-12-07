<template>
  <div class="profile-container">
    <el-alert
      v-if="isOnboarding"
      class="onboarding-alert"
      title="请完善个人信息"
      description="请填写昵称，并至少提供邮箱或手机号。"
      type="warning"
      :closable="false"
      show-icon
    />

    <el-card shadow="never">
      <template #header>
        <span>个人信息</span>
      </template>

      <el-row :gutter="40">
        <el-col :xs="24" :md="16">
          <el-alert v-if="saveError" class="social-load-error" :title="saveError" type="error" show-icon :closable="false" />
          <el-form @submit.prevent
            ref="formRef"
            :model="form"
            :rules="rules"
            label-position="top"
            :disabled="saving"
            style="max-width: 500px"
          >
            <el-form-item label="用户名">
              <el-input v-model="form.username" disabled />
            </el-form-item>
            <el-form-item label="昵称" prop="nickname">
              <el-input v-model="form.nickname" placeholder="请输入昵称" />
            </el-form-item>
            <el-form-item label="邮箱" prop="email">
              <el-input v-model="form.email" placeholder="请输入邮箱" />
            </el-form-item>
            <el-form-item label="手机号" prop="phone">
              <el-input v-model="form.phone" placeholder="请输入手机号" />
            </el-form-item>
            <el-form-item label="性别" prop="gender">
              <DictSelect v-model="form.gender" type="sys_user_sex" />
            </el-form-item>
            <el-form-item label="生日" prop="birthday">
              <el-date-picker
                v-model="form.birthday"
                type="date"
                placeholder="请选择生日"
                value-format="YYYY-MM-DD"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="地址" prop="address">
              <el-input v-model="form.address" placeholder="请输入地址" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="saving" :disabled="avatarUploading" @click="handleSave">
                保存
              </el-button>
            </el-form-item>
          </el-form>
        </el-col>

        <el-col :xs="24" :md="8">
          <div class="avatar-section">
            <FileUpload v-model="form.avatarUrl" accept="image/*" :max-size="2" :disabled="saving" tip="支持 jpg/png/gif，最大 2MB" @uploading="avatarUploading = $event" />
          </div>
        </el-col>
      </el-row>
    </el-card>

    <el-card v-if="runtimeConfigStore.tenantEnabled" shadow="hover" class="tenant-card">
      <template #header>
        <span>所属企业</span>
      </template>

      <el-descriptions :column="compact ? 1 : 2" border>
        <el-descriptions-item label="企业名称">{{ tenantInfo.name }}</el-descriptions-item>
        <el-descriptions-item label="企业编码">{{ tenantInfo.tenantCode }}</el-descriptions-item>
        <el-descriptions-item label="联系人">{{ tenantInfo.contactName }}</el-descriptions-item>
        <el-descriptions-item label="联系电话">{{ tenantInfo.contactPhone }}</el-descriptions-item>
        <el-descriptions-item label="企业域名">{{ tenantInfo.domain }}</el-descriptions-item>
        <el-descriptions-item label="到期时间">{{ tenantInfo.expireTime }}</el-descriptions-item>
        <el-descriptions-item label="状态" :span="2">
          <el-tag :type="tenantStatusType">
            {{ tenantStatusLabel }}
          </el-tag>
        </el-descriptions-item>
      </el-descriptions>
    </el-card>


    <el-card shadow="hover" class="social-binding-card" v-loading="socialLoading">
      <template #header>
        <span>第三方账号绑定</span>
      </template>

      <el-alert v-if="socialLoadError" class="social-load-error" :title="socialLoadError" type="warning" show-icon :closable="false">
        <template #default><el-button link type="primary" @click="loadSocialData">重新加载</el-button></template>
      </el-alert>

      <div v-if="unboundSocialProviders.length" class="social-provider-actions">
        <div
          v-for="provider in unboundSocialProviders"
          :key="provider.providerType"
          class="social-provider-action"
        >
          <div>
            <div class="social-provider-name">{{ provider.providerName }}</div>
            <div class="social-binding-subtitle">{{ provider.providerType }}</div>
          </div>
          <el-button
            type="primary"
            plain
            :loading="bindingProviderType === provider.providerType"
            :disabled="Boolean(bindingProviderType || unbindingProviderType || socialLoading)"
            @click="handleBind(provider.providerType)"
          >
            绑定
          </el-button>
        </div>
      </div>

      <el-empty
        v-if="!socialLoadError && !socialBindings.length && !unboundSocialProviders.length"
        description="暂无可用的第三方登录平台"
        :image-size="72"
      />
      <el-empty
        v-else-if="!socialLoadError && !socialBindings.length"
        description="暂未绑定第三方账号"
        :image-size="72"
      />

      <div v-if="socialBindings.length" class="social-binding-list">
        <div v-for="binding in socialBindings" :key="binding.id" class="social-binding-item">
          <div class="social-binding-meta">
            <div class="social-binding-title">
              <span>{{ binding.providerName }}</span>
              <el-tag size="small">{{ binding.providerType }}</el-tag>
            </div>
            <div class="social-binding-subtitle">
              <span>{{ binding.nickname || binding.providerUserId }}</span>
              <span v-if="binding.email">· {{ binding.email }}</span>
            </div>
          </div>
          <el-button type="danger" plain size="small" :loading="unbindingProviderType === binding.providerType" :disabled="Boolean(bindingProviderType || unbindingProviderType || socialLoading)" @click="handleUnbind(binding.providerType)">
            解绑
          </el-button>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { useMediaQuery } from '@/composables/useMediaQuery'
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import { useRuntimeConfigStore, useUserStore } from '@/stores'
import { updateProfile } from '@/api/management/user'
import {
  getSocialBindAuthorizeUrl,
  getSocialBindings,
  getSocialProviders,
  unbindSocialAccount,
  type SocialBindingItem,
  type SocialProviderItem,
} from '@/api/common/social'
import DictSelect from '@/components/business/DictSelect.vue'
import FileUpload from '@/components/business/FileUpload.vue'
import { resolveSafeExternalUrl } from '@/utils/safeExternalUrl'
import { resolveFileUrl } from '@/utils/fileUrl'

const compact = useMediaQuery('(max-width: 640px)')
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const runtimeConfigStore = useRuntimeConfigStore()
const isOnboarding = computed(() => route.query.onboarding === '1')
const formRef = ref<FormInstance>()
const saving = shallowRef(false)
const saveError = shallowRef('')
const avatarUploading = shallowRef(false)
const socialBindings = shallowRef<SocialBindingItem[]>([])
const socialProviders = shallowRef<SocialProviderItem[]>([])
const bindingProviderType = shallowRef('')
const socialLoading = shallowRef(false)
const socialLoadError = shallowRef('')
const unbindingProviderType = shallowRef('')

const boundProviderTypes = computed(() => new Set(
  socialBindings.value
    .map(binding => String(binding?.providerType ?? '').toUpperCase())
    .filter(Boolean),
))
const unboundSocialProviders = computed(() => socialProviders.value.filter(
  provider => {
    const providerType = String(provider?.providerType ?? '').toUpperCase()
    return Boolean(providerType) && !boundProviderTypes.value.has(providerType)
  },
))

const tenantInfo = computed(() => {
  const user = userStore.userInfo || {}
  const tenant = user.tenant || user.tenantInfo || {}
  return {
    name: tenant.name || user.tenantName || (user.tenantId ? `租户 #${user.tenantId}` : '未分配'),
    tenantCode: tenant.tenantCode || user.tenantCode || '-',
    contactName: tenant.contactName || user.tenantContactName || '-',
    contactPhone: tenant.contactPhone || user.tenantContactPhone || '-',
    domain: tenant.domain || user.tenantDomain || '-',
    expireTime: tenant.expireTime || user.tenantExpireTime || '长期有效',
    status: tenant.status ?? user.tenantStatus,
  }
})
const tenantStatusLabel = computed(() => {
  if (isStatusValue(tenantInfo.value.status, 0)) return '正常'
  if (isStatusValue(tenantInfo.value.status, 1)) return '停用'
  return '未提供'
})
const tenantStatusType = computed(() => {
  if (isStatusValue(tenantInfo.value.status, 0)) return 'success'
  if (isStatusValue(tenantInfo.value.status, 1)) return 'info'
  return 'warning'
})

function isStatusValue(value: unknown, expected: number): boolean {
  return value === expected || value === String(expected)
}

const form = reactive({
  id: undefined as number | undefined,
  username: '',
  nickname: '',
  email: '',
  phone: '',
  gender: '',
  birthday: '',
  address: '',
  avatarUrl: '',
})

const rules: FormRules = {
  nickname: [{ required: true, whitespace: true, message: '请输入昵称', trigger: 'blur' }],
  email: [
    { type: 'email', message: '请输入正确的邮箱地址', trigger: 'blur' },
  ],
  phone: [
    { pattern: /^$|^[0-9+() -]{6,20}$/, message: '请输入正确的手机号', trigger: 'blur' },
  ],
}

function loadUserInfo() {
  const user = userStore.userInfo
  if (user) {
    form.id = user.id
    form.username = user.username || ''
    form.nickname = user.nickname || ''
    form.email = user.email || ''
    form.phone = user.phone || ''
    form.gender = user.gender == null ? '' : String(user.gender)
    form.birthday = user.birthday || ''
    form.address = user.address || ''
    form.avatarUrl = resolveFileUrl(user.avatarUrl || user.avatar || '')
  }
}

async function handleSave() {
  if (saving.value || avatarUploading.value) return
  if (isOnboarding.value && !form.email.trim() && !form.phone.trim()) {
    ElMessage.warning('请至少填写邮箱或手机号')
    return
  }
  saving.value = true
  saveError.value = ''
  try {
    const valid = await validateForm(formRef.value)
    if (!valid) return
    const response = await updateProfile({
      nickname: form.nickname,
      email: form.email,
      phone: form.phone,
      gender: form.gender,
      birthday: form.birthday ?? '',
      address: form.address,
      avatarUrl: form.avatarUrl,
    })
    if (response.data === false) throw new Error('个人资料未保存，请重试')
    ElMessage.success('保存成功')
    await userStore.getInfo()
    if (isOnboarding.value) {
      const query = { ...route.query }
      delete query.onboarding
      await router.replace({ path: route.path, query })
    }
  } catch (error: unknown) {
    saveError.value = error instanceof Error ? error.message : '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

async function loadSocialData() {
  socialLoading.value = true
  socialLoadError.value = ''
  try {
    const [bindingsResult, providersResult] = await Promise.allSettled([
      getSocialBindings(),
      getSocialProviders(),
    ])
    const errors: string[] = []
    if (bindingsResult.status === 'fulfilled') {
      socialBindings.value = Array.isArray(bindingsResult.value.data) ? bindingsResult.value.data : []
    } else {
      socialBindings.value = []
      errors.push(bindingsResult.reason instanceof Error && bindingsResult.reason.message ? bindingsResult.reason.message : '已绑定第三方账号加载失败')
    }
    if (providersResult.status === 'fulfilled') {
      socialProviders.value = Array.isArray(providersResult.value.data) ? providersResult.value.data : []
    } else {
      socialProviders.value = []
      errors.push(providersResult.reason instanceof Error && providersResult.reason.message ? providersResult.reason.message : '第三方登录平台加载失败')
    }
    if (errors.length) socialLoadError.value = `${errors.join('；')}，请重试`
  } finally {
    socialLoading.value = false
  }
}

async function handleBind(providerType: string) {
  bindingProviderType.value = providerType
  try {
    const res = await getSocialBindAuthorizeUrl(providerType)
    const authorizeUrl = res.data?.authorizeUrl
    if (!authorizeUrl) throw new Error('未获取到第三方授权地址')
    const safeUrl = resolveSafeExternalUrl(authorizeUrl)
    if (!safeUrl) throw new Error('第三方授权地址格式不受支持')
    window.location.href = safeUrl
  } catch (error: any) {
    bindingProviderType.value = ''
    ElMessage.error(error?.message || '发起第三方账号绑定失败')
  }
}

async function handleUnbind(providerType: string) {
  if (bindingProviderType.value || unbindingProviderType.value || socialLoading.value) return
  unbindingProviderType.value = providerType
  try {
    await ElMessageBox.confirm(`确认解绑 ${providerType} 吗？`, '提示', {
      type: 'warning',
    })
    await unbindSocialAccount(providerType)
    ElMessage.success('解绑成功')
    await loadSocialData()
  } catch (error: any) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error?.message || '解绑失败')
    }
  } finally {
    unbindingProviderType.value = ''
  }
}

onMounted(() => {
  loadUserInfo()
  void loadSocialData()
  if (route.query.socialBound) {
    const query = { ...route.query }
    delete query.socialBound
    void router.replace({ path: route.path, query })
  }
})
</script>

<style scoped>
.profile-container {
  padding: 20px;
  max-width: 900px;
}

.onboarding-alert {
  margin-bottom: 20px;
}

.tenant-card,
.social-binding-card {
  margin-top: 20px;
}

.social-provider-actions,
.social-binding-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.social-provider-actions {
  margin-bottom: 16px;
}

.social-provider-action,
.social-binding-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
}

.social-provider-action {
  background: var(--el-fill-color-lighter);
}

.social-provider-name {
  color: var(--el-text-color-primary);
  font-weight: 600;
}

.social-binding-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.social-binding-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--el-text-color-primary);
}

.social-binding-subtitle {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.avatar-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 20px;
  width: 200px;
}
</style>
