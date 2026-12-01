<template>
  <main class="onboarding-page">
    <section v-loading="initialLoading" class="onboarding-shell">
      <aside class="provider-pane">
        <el-button class="back-button" text :icon="ArrowLeft" @click="goLogin">返回登录</el-button>
        <div class="provider-identity">
          <el-avatar :size="64" :src="providerAvatarUrl">
            <el-icon><UserFilled /></el-icon>
          </el-avatar>
          <div>
            <span class="provider-name">{{ onboarding?.providerProfile?.providerName || providerType || '第三方账号' }}</span>
            <strong>{{ onboarding?.providerProfile?.nickname || '待绑定账号' }}</strong>
            <span v-if="onboarding?.providerProfile?.email">{{ onboarding.providerProfile.email }}</span>
            <span v-else-if="onboarding?.providerProfile?.mobile">{{ onboarding.providerProfile.mobile }}</span>
          </div>
        </div>
        <el-alert
          v-if="onboarding?.contactVerificationRequired"
          title="需使用第三方已验证的邮箱或手机号"
          type="info"
          :closable="false"
          show-icon
        />
      </aside>

      <div class="form-pane">
        <template v-if="pendingApproval">
          <div class="result-state">
            <el-icon class="result-icon"><Clock /></el-icon>
            <h1>企业资料已提交</h1>
            <p>管理员审核通过后即可使用该企业账号登录。</p>
            <el-button type="primary" @click="goLogin">返回登录页</el-button>
          </div>
        </template>

        <template v-else-if="onboarding">
          <header class="form-header">
            <h1>完成账号设置</h1>
            <p>选择适合当前账号的加入方式。</p>
          </header>

          <el-segmented v-model="activeMode" :options="modeOptions" class="mode-switch" />

          <el-form @submit.prevent
            v-if="activeMode === 'BIND_EXISTING_ACCOUNT'"
            ref="bindFormRef"
            :model="bindForm"
            :rules="bindRules"
            label-position="top"
            size="large"
          >
            <el-form-item v-if="onboarding.tenantEnabled && !onboarding.tenantContextBound" label="企业编码" prop="tenantCode">
              <el-input v-model="bindForm.tenantCode" placeholder="授权时未填写企业编码则在此填写" />
            </el-form-item>
            <div class="form-grid">
              <el-form-item label="用户名" prop="username">
                <el-input v-model="bindForm.username" autocomplete="username" />
              </el-form-item>
              <el-form-item label="密码" prop="password">
                <el-input v-model="bindForm.password" type="password" show-password autocomplete="current-password" />
              </el-form-item>
            </div>
          </el-form>

          <el-form @submit.prevent
            v-else
            ref="registrationFormRef"
            :model="registrationForm"
            :rules="registrationRules"
            label-position="top"
            size="large"
          >
            <div v-if="activeMode === 'CREATE_TENANT'" class="form-grid">
              <el-form-item label="企业名称" prop="tenantName">
                <el-input v-model="registrationForm.tenantName" maxlength="100" />
              </el-form-item>
              <el-form-item label="企业编码" prop="tenantCode">
                <el-input v-model="registrationForm.tenantCode" maxlength="50" />
              </el-form-item>
            </div>

            <el-form-item v-if="activeMode === 'ACCEPT_INVITATION'" label="邀请码" prop="invitationCode">
              <el-input v-model="registrationForm.invitationCode" maxlength="64" />
            </el-form-item>

            <div class="form-grid">
              <el-form-item label="用户名" prop="username">
                <el-input v-model="registrationForm.username" autocomplete="username" maxlength="50" />
              </el-form-item>
              <el-form-item label="昵称" prop="nickname">
                <el-input v-model="registrationForm.nickname" maxlength="50" />
              </el-form-item>
              <el-form-item label="邮箱" prop="email">
                <el-input v-model="registrationForm.email" autocomplete="email" maxlength="100" />
              </el-form-item>
              <el-form-item label="手机号" prop="phone">
                <el-input v-model="registrationForm.phone" autocomplete="tel" maxlength="20" />
              </el-form-item>
              <el-form-item label="本地密码" prop="password" class="full-row">
                <el-input
                  v-model="registrationForm.password"
                  type="password"
                  show-password
                  autocomplete="new-password"
                  placeholder="可选，8-64 位"
                />
              </el-form-item>
            </div>

            <el-form-item prop="termsAccepted" class="terms-item">
              <el-checkbox v-model="registrationForm.termsAccepted">同意服务条款和隐私政策</el-checkbox>
            </el-form-item>
          </el-form>

          <div class="submit-row">
            <el-button type="primary" size="large" :loading="submitting" @click="submitCurrentMode">
              {{ submitLabel }}
            </el-button>
          </div>
        </template>

        <div v-else-if="loadError" class="result-state">
          <el-icon class="result-icon error"><CircleCloseFilled /></el-icon>
          <h1>引导信息已失效</h1>
          <p>{{ loadError }}</p>
          <el-button type="primary" @click="goLogin">重新登录</el-button>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { computed, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { ArrowLeft, CircleCloseFilled, Clock, UserFilled } from '@element-plus/icons-vue'
import {
  acceptSocialInvitation,
  bindSocialAccount,
  getSocialOnboarding,
  registerSocialTenant,
  registerSocialUser,
  type SocialCallbackResult,
  type SocialLoginData,
  type SocialOnboardingAction,
  type SocialOnboardingResult,
  type SocialRegisterUserPayload,
} from '@/api/common/social'
import { usePermissionStore, useRuntimeConfigStore, useUserStore } from '@/stores'
import { setTokenData, setUser } from '@/utils/auth'
import { resolveFileUrl } from '@/utils/fileUrl'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const permissionStore = usePermissionStore()
const runtimeConfigStore = useRuntimeConfigStore()

const bindToken = String(route.query.bindToken || '')
const providerType = String(route.query.providerType || '')
const initialLoading = shallowRef(true)
const submitting = shallowRef(false)
const pendingApproval = shallowRef(false)
const loadError = shallowRef('')
const onboarding = shallowRef<SocialOnboardingResult>()
const providerAvatarUrl = computed(() => resolveFileUrl(onboarding.value?.providerProfile?.avatarUrl))
const activeMode = ref<SocialOnboardingAction>('BIND_EXISTING_ACCOUNT')
const bindFormRef = ref<FormInstance>()
const registrationFormRef = ref<FormInstance>()

const modeLabels: Record<SocialOnboardingAction, string> = {
  BIND_EXISTING_ACCOUNT: '绑定已有账号',
  CREATE_TENANT: '创建企业',
  ACCEPT_INVITATION: '邀请码加入',
  REGISTER_USER: '创建个人账号',
}

const modeOptions = computed(() => (onboarding.value?.allowedActions || []).map(value => ({
  label: modeLabels[value],
  value,
})))

const submitLabel = computed(() => ({
  BIND_EXISTING_ACCOUNT: '绑定并登录',
  CREATE_TENANT: '创建企业并继续',
  ACCEPT_INVITATION: '加入企业并登录',
  REGISTER_USER: '创建账号并登录',
}[activeMode.value]))

const bindForm = reactive({ tenantCode: '', username: '', password: '' })
const registrationForm = reactive({
  tenantName: '',
  tenantCode: '',
  invitationCode: '',
  username: '',
  nickname: '',
  email: '',
  phone: '',
  password: '',
  termsAccepted: false,
})

const bindRules: FormRules = {
  tenantCode: [{ validator: (_rule, value, callback) => {
    if (!onboarding.value?.tenantEnabled || onboarding.value.tenantContextBound || value?.trim()) callback()
    else callback(new Error('请输入企业编码'))
  }, trigger: 'blur' }],
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

const registrationRules: FormRules = {
  tenantName: [{ required: true, message: '请输入企业名称', trigger: 'blur' }],
  tenantCode: [
    { required: true, message: '请输入企业编码', trigger: 'blur' },
    { pattern: /^[A-Za-z0-9_-]{3,50}$/, message: '企业编码为 3-50 位字母、数字、下划线或短横线', trigger: 'blur' },
  ],
  invitationCode: [{ required: true, message: '请输入邀请码', trigger: 'blur' }],
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { pattern: /^[A-Za-z0-9_.-]{3,50}$/, message: '用户名为 3-50 位字母、数字、点、下划线或短横线', trigger: 'blur' },
  ],
  nickname: [{ required: true, message: '请输入昵称', trigger: 'blur' }],
  email: [{ type: 'email', message: '请输入正确的邮箱地址', trigger: 'blur' }],
  phone: [{ pattern: /^$|^[0-9+() -]{6,20}$/, message: '请输入正确的手机号', trigger: 'blur' }],
  password: [{ validator: (_rule, value, callback) => {
    if (!value || (value.length >= 8 && value.length <= 64)) callback()
    else callback(new Error('密码长度需要在 8-64 位之间'))
  }, trigger: 'blur' }],
  termsAccepted: [{ validator: (_rule, value, callback) => {
    if (value) callback()
    else callback(new Error('请先同意服务条款和隐私政策'))
  }, trigger: 'change' }],
}

watch(activeMode, () => {
  bindFormRef.value?.clearValidate()
  registrationFormRef.value?.clearValidate()
})

function buildUserPayload(): SocialRegisterUserPayload {
  return {
    bindToken,
    username: registrationForm.username.trim(),
    nickname: registrationForm.nickname.trim(),
    email: registrationForm.email.trim() || undefined,
    phone: registrationForm.phone.trim() || undefined,
    password: registrationForm.password || undefined,
    termsAccepted: registrationForm.termsAccepted,
  }
}

async function completeLogin(login: SocialLoginData, profileRequired = false) {
  setUser(login)
  setTokenData({
    token: login.token,
    refreshToken: login.refreshToken || '',
    expiresIn: login.expiresIn,
  })
  userStore.token = login.token
  await userStore.getInfo()
  const accessRoutes = await permissionStore.generateRoutes(userStore.menus)
  accessRoutes.forEach(routeRecord => router.addRoute('Layout', routeRecord))
  await runtimeConfigStore.loadRuntimeConfig()
  permissionStore.setGeneratedTenantEnabled(runtimeConfigStore.tenantEnabled)
  await router.replace(profileRequired ? '/person?onboarding=1' : '/home')
}

async function handleResult(result?: SocialCallbackResult) {
  if (result?.status === 'TENANT_PENDING_APPROVAL') {
    pendingApproval.value = true
    return
  }
  if (result?.status !== 'LOGIN_SUCCESS' || !result.login) {
    throw new Error('登录结果无效，请重新发起第三方登录')
  }
  await completeLogin(result.login, Boolean(result.profileRequired))
}

async function submitCurrentMode() {
  if (!bindToken || submitting.value) return
  const form = activeMode.value === 'BIND_EXISTING_ACCOUNT' ? bindFormRef.value : registrationFormRef.value
  const valid = await validateForm(form)
  if (!valid) return

  if (onboarding.value?.contactVerificationRequired
    && activeMode.value !== 'BIND_EXISTING_ACCOUNT'
    && !registrationForm.email.trim()
    && !registrationForm.phone.trim()) {
    ElMessage.warning('请填写第三方已验证的邮箱或手机号')
    return
  }

  submitting.value = true
  try {
    let response: any
    if (activeMode.value === 'BIND_EXISTING_ACCOUNT') {
      response = await bindSocialAccount({
        bindToken,
        tenantCode: bindForm.tenantCode.trim() || undefined,
        username: bindForm.username.trim(),
        password: bindForm.password,
      })
    } else if (activeMode.value === 'CREATE_TENANT') {
      response = await registerSocialTenant({
        bindToken,
        tenantName: registrationForm.tenantName.trim(),
        tenantCode: registrationForm.tenantCode.trim(),
        user: buildUserPayload(),
      })
    } else if (activeMode.value === 'ACCEPT_INVITATION') {
      response = await acceptSocialInvitation({
        bindToken,
        invitationCode: registrationForm.invitationCode.trim(),
        user: buildUserPayload(),
      })
    } else {
      response = await registerSocialUser(buildUserPayload())
    }
    await handleResult(response.data)
  } catch (error: any) {
    ElMessage.error(error?.message || '账号设置失败')
  } finally {
    submitting.value = false
  }
}

async function loadOnboarding() {
  if (!bindToken) {
    loadError.value = '缺少绑定令牌，请重新发起第三方登录。'
    initialLoading.value = false
    return
  }
  try {
    const response = await getSocialOnboarding(bindToken)
    onboarding.value = response.data
    const firstMode = response.data?.allowedActions?.[0]
    if (!firstMode) throw new Error('当前没有可用的账号处理方式')
    activeMode.value = firstMode
    registrationForm.nickname = response.data?.providerProfile?.nickname || ''
    registrationForm.email = response.data?.providerProfile?.email || ''
    registrationForm.phone = response.data?.providerProfile?.mobile || ''
  } catch (error: any) {
    loadError.value = error?.message || '无法读取第三方账号引导信息'
  } finally {
    initialLoading.value = false
  }
}

function goLogin() {
  router.replace('/login')
}

onMounted(loadOnboarding)
</script>

<style scoped>
.onboarding-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 32px;
  background: #eef1f4;
}

.onboarding-shell {
  display: grid;
  grid-template-columns: minmax(240px, 300px) minmax(0, 1fr);
  width: min(980px, 100%);
  min-height: 620px;
  overflow: hidden;
  border: 1px solid #dfe4ea;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 20px 50px rgb(15 23 42 / 10%);
}

.provider-pane {
  display: flex;
  flex-direction: column;
  gap: 28px;
  padding: 28px;
  background: #18212b;
  color: #fff;
}

.back-button {
  align-self: flex-start;
  color: #d6dde5;
}

.provider-identity {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.provider-identity > div {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 6px;
}

.provider-identity strong,
.provider-identity span {
  overflow-wrap: anywhere;
}

.provider-identity strong {
  font-size: 20px;
  letter-spacing: 0;
}

.provider-identity span:not(.provider-name) {
  color: #aeb9c5;
  font-size: 13px;
}

.provider-name {
  color: #69c0a5;
  font-size: 13px;
}

.form-pane {
  min-width: 0;
  padding: 42px 48px;
}

.form-header h1,
.result-state h1 {
  margin: 0;
  font-size: 26px;
  letter-spacing: 0;
}

.form-header p,
.result-state p {
  margin: 8px 0 0;
  color: var(--el-text-color-secondary);
  line-height: 1.6;
}

.mode-switch {
  width: 100%;
  margin: 28px 0;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 18px;
}

.full-row,
.terms-item {
  grid-column: 1 / -1;
}

.submit-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.submit-row .el-button {
  min-width: 180px;
}

.result-state {
  display: flex;
  min-height: 520px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  text-align: center;
}

.result-icon {
  font-size: 52px;
  color: var(--el-color-warning);
}

.result-icon.error {
  color: var(--el-color-danger);
}

@media (max-width: 760px) {
  .onboarding-page {
    padding: 0;
    place-items: stretch;
  }

  .onboarding-shell {
    grid-template-columns: 1fr;
    min-height: 100vh;
    border: 0;
    border-radius: 0;
  }

  .provider-pane {
    gap: 18px;
    padding: 20px;
  }

  .provider-identity {
    flex-direction: row;
    align-items: center;
  }

  .form-pane {
    padding: 28px 20px 40px;
  }

  .form-grid {
    grid-template-columns: 1fr;
  }

  .mode-switch :deep(.el-segmented__group) {
    flex-wrap: wrap;
  }

  .submit-row .el-button {
    width: 100%;
  }
}
</style>
