<template>
  <div class="login-container">
    <div class="login-theme"><PublicThemeToggle /></div>
    <div class="login-wrapper">
<!-- 左侧品牌区域 -->
      <div class="login-branding">
        <div class="brand-content">
          <img src="/core-mark.svg" alt="" class="brand-icon" />
          <h1 class="brand-title">Miosen Core</h1>
        </div>
      </div>

<!-- 登录卡片 -->
      <el-card class="login-card" shadow="always">
        <div class="login-header">
          <h2 class="login-title">欢迎回来</h2>
          <p class="login-subtitle">请登录您的账户</p>
        </div>

        <el-alert
          v-if="configError"
          class="login-config-error"
          type="error"
          :closable="false"
          title="无法读取系统登录配置"
        >
          <template #default>
            <el-button link type="primary" @click="loadRuntimeConfig">重新加载</el-button>
          </template>
        </el-alert>

        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          :validate-on-rule-change="false"
          label-width="0"
          size="large"
          @submit.prevent="handleLogin"
        >
          <el-form-item v-if="tenantEnabled" prop="tenantCode">
            <el-input
              v-model="form.tenantCode"
              placeholder="请输入企业编码"
              prefix-icon="OfficeBuilding"
              name="tenantCode"
              autocomplete="organization"
              aria-label="企业编码"
              autocapitalize="none"
              spellcheck="false"
              clearable
            />
          </el-form-item>
          <el-form-item prop="username">
            <el-input
              v-model="form.username"
              placeholder="请输入用户名"
              prefix-icon="User"
              name="username"
              autocomplete="username"
              aria-label="用户名"
              autocapitalize="none"
              spellcheck="false"
            />
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="请输入密码"
              prefix-icon="Lock"
              name="password"
              autocomplete="current-password"
              aria-label="密码"
              show-password
            />
          </el-form-item>
          <PasswordCaptcha v-if="configReady && captchaEnabled" ref="loginCaptchaField"
            v-model="loginCaptcha" purpose="LOGIN" :disabled="loading" />
          <el-form-item>
            <el-button
              type="primary"
              class="login-btn"
              native-type="submit"
              :loading="loading || runtimeConfigStore.loading"
              :disabled="!configReady"
            >
              {{ loginButtonLabel }}
            </el-button>
          </el-form-item>
        </el-form>

        <el-button v-if="configReady && runtimeConfigStore.config.passwordRegistrationEnabled" link type="primary"
          :disabled="loading" @click="registrationVisible = true">还没有账号？立即注册</el-button>

        <div v-if="loginStage" class="login-progress" role="status" aria-live="polite">
          <div class="login-progress__heading">
            <span class="login-stage__spinner" aria-hidden="true" />
            <span>{{ loginStage }}</span>
            <small>请勿关闭页面</small>
          </div>
          <ol class="login-progress__steps">
            <li
              v-for="(step, index) in LOGIN_STEPS"
              :key="step.label"
              :class="{
                'is-active': index === loginStepIndex,
                'is-done': index < loginStepIndex,
              }"
            >
              <span class="login-progress__index">
                <el-icon v-if="index < loginStepIndex"><Check /></el-icon>
                <template v-else>{{ index + 1 }}</template>
              </span>
              <span>{{ step.label }}</span>
            </li>
          </ol>
        </div>

        <div v-else-if="loginError" class="login-failure" role="alert">
          <div class="login-failure__message">
            <el-icon><WarningFilled /></el-icon>
            <div>
              <strong>未能进入控制台</strong>
              <p>{{ loginError }}</p>
            </div>
          </div>
          <div class="login-failure__actions">
            <el-button type="primary" size="small" @click="retryLogin">重试</el-button>
            <el-button size="small" @click="switchAccount">切换账号</el-button>
          </div>
        </div>

        <div v-if="socialProviders.length" class="social-login-section">
          <div class="social-divider">
            <span>第三方登录</span>
          </div>
          <div class="social-provider-list">
            <SocialLoginButton
              v-for="provider in socialProviders"
              :key="provider.providerType"
              :provider="provider"
              :disabled="!configReady || runtimeConfigStore.loading"
              @select="handleSocialLogin"
            />
          </div>
        </div>
      </el-card>
    </div>

    <AccountRegistrationDialog v-if="registrationVisible" :tenant-enabled="tenantEnabled" :captcha-enabled="captchaEnabled"
      @close="registrationVisible = false" @registered="handleRegistered" />
<!-- 验证码弹窗 -->
    <el-dialog
      v-model="verifyVisible"
      title="新设备验证"
      width="min(420px, 94vw)"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :show-close="false"
      destroy-on-close
    >
      <div class="verify-tip">
        <el-icon :size="20" color="#E6A23C"><WarningFilled /></el-icon>
        <span>检测到新设备登录，需要验证身份</span>
      </div>

      <div v-if="!verifyForm.codeType" class="verify-methods">
        <p class="verify-label">请选择验证方式：</p>
        <el-button
          v-if="verifyData.phone"
          class="verify-method-btn"
          @click="selectVerifyMethod(1)"
        >
          <el-icon><Iphone /></el-icon>
          <span>发送短信验证码至 {{ verifyData.phone }}</span>
        </el-button>
        <el-button
          v-if="verifyData.email"
          class="verify-method-btn"
          @click="selectVerifyMethod(2)"
        >
          <el-icon><Message /></el-icon>
          <span>发送邮箱验证码至 {{ verifyData.email }}</span>
        </el-button>
        <el-empty
          v-if="!verifyData.phone && !verifyData.email"
          description="未绑定手机或邮箱，无法验证"
          :image-size="60"
        />
      </div>

      <div v-else class="verify-code-area">
        <p class="verify-label">
          {{ sending ? '正在发送验证码至：' : countdown > 0 ? '验证码已发送至：' : '验证码发送至：' }}
          <strong>{{ verifyForm.codeType === 1 ? verifyData.phone : verifyData.email }}</strong>
          <el-link type="primary" :underline="false" class="switch-btn" :disabled="sending" @click="switchMethod">切换</el-link>
        </p>
        <el-form @submit.prevent="handleVerify">
          <el-form-item>
            <div class="code-input-row">
              <el-input
                v-model="verifyForm.code"
                placeholder="请输入6位验证码"
                maxlength="6"
                name="verificationCode"
                autocomplete="one-time-code"
                inputmode="numeric"
                aria-label="验证码"
                size="large"
              />
              <el-button
                size="large"
                :loading="sending"
                :disabled="sending || countdown > 0"
                @click="sendCode"
              >
                {{ countdown > 0 ? `${countdown}s` : '发送验证码' }}
              </el-button>
            </div>
          </el-form-item>
          <PasswordCaptcha v-if="captchaEnabled" ref="verifyCaptchaField"
            v-model="verifyCaptcha" purpose="LOGIN" :disabled="verifyLoading" />
          <el-form-item>
            <el-button
              type="primary"
              size="large"
              class="verify-btn"
              native-type="submit"
              :loading="verifyLoading"
              :disabled="verifyForm.code.length !== 6 || (captchaEnabled && !verifyCaptcha)"
            >
              验证
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <template #footer>
        <el-button @click="cancelVerify">取消</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { validateForm } from '@/utils/form'
import { computed, onMounted, onUnmounted, reactive, ref, shallowRef } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { WarningFilled, Iphone, Message, Check } from '@element-plus/icons-vue'
import { useUserStore, usePermissionStore, useRuntimeConfigStore } from '@/stores'
import { getCode } from '@/api/common/auth'
import { getSocialAuthorizeUrl, getSocialProviders, type SocialProviderItem } from '@/api/common/social'
import type { LoginParams, PasswordCaptchaProof } from '@/api/common/auth'
import { resolveInternalRedirect } from '@/utils/redirect'
import SocialLoginButton from '@/components/login/SocialLoginButton.vue'
import AccountRegistrationDialog from '@/components/login/AccountRegistrationDialog.vue'
import PasswordCaptcha from '@/components/login/PasswordCaptcha.vue'
import PublicThemeToggle from '@/components/business/PublicThemeToggle.vue'
import type { RegistrationResult } from '@/api/common/auth'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const permissionStore = usePermissionStore()
const runtimeConfigStore = useRuntimeConfigStore()
const tenantEnabled = computed(() => runtimeConfigStore.tenantEnabled)
const captchaEnabled = computed(() => !!runtimeConfigStore.config.passwordCaptchaEnabled)
const loginCaptcha = shallowRef<PasswordCaptchaProof>()
const verifyCaptcha = shallowRef<PasswordCaptchaProof>()
const loginCaptchaField = ref<InstanceType<typeof PasswordCaptcha>>()
const verifyCaptchaField = ref<InstanceType<typeof PasswordCaptcha>>()

const formRef = ref<FormInstance>()
const loading = shallowRef(false)
const socialProviders = shallowRef<SocialProviderItem[]>([])
const configReady = ref(false)
const registrationVisible = shallowRef(false)

function handleRegistered(result: RegistrationResult) {
  registrationVisible.value = false
  form.username = result.username
  form.tenantCode = result.tenantCode || ''
  form.password = ''
}
const configError = ref(false)
const loginStage = shallowRef('')
const loginError = shallowRef('')
const loginButtonLabel = computed(() => loginStage.value || '登录')
const LOGIN_STEPS = [
  { label: '验证身份' },
  { label: '加载权限' },
  { label: '进入控制台' },
] as const
const loginStepIndex = computed(() => {
  if (!loginStage.value) return -1
  if (loginStage.value.includes('验证')) return 0
  if (loginStage.value.includes('资料') || loginStage.value.includes('权限')) return 1
  if (loginStage.value.includes('控制台') || loginStage.value.includes('准备')) return 2
  return 0
})

const form = reactive({
  tenantCode: '',
  username: '',
  password: '',
})

const rules = computed<FormRules>(() => ({
  tenantCode: tenantEnabled.value
    ? [{ required: true, message: '请输入企业编码', trigger: 'blur' }]
    : [],
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}))

// 验证码处理
const verifyVisible = ref(false)
const verifyLoading = ref(false)
const sending = ref(false)
const countdown = ref(0)
let countdownTimer: ReturnType<typeof setInterval> | null = null

const verifyData = reactive({
  phone: '',
  email: '',
  userId: 0,
})

const verifyForm = reactive({
  codeType: 0,
  code: '',
})

let loginParams: LoginParams = { username: '', password: '' }

function setLoginStage(stage: string) {
  loginStage.value = stage
}

async function completeAuthentication(successMessage: string) {
  setLoginStage('正在加载用户资料与权限')
  await userStore.getInfo()
  setLoginStage('正在准备控制台')
  const accessRoutes = await permissionStore.generateRoutes(userStore.menus)
  if (accessRoutes.length === 0) {
    throw new Error('当前账号没有可访问的控制台菜单，请联系管理员')
  }
  accessRoutes.forEach(r => router.addRoute('Layout', r))
  permissionStore.setGeneratedTenantEnabled(runtimeConfigStore.tenantEnabled)
  await router.push(resolveInternalRedirect(route.query.redirect))
  // 进入控制台后再提示，避免提示层遮挡操作入口或页面标题。
  ElMessage.success({
    message: successMessage,
    offset: window.innerWidth <= 768 ? 84 : 20,
  })
}

function retryLogin() {
  loginError.value = ''
  void handleLogin()
}

function switchAccount() {
  loginError.value = ''
  form.username = ''
  form.password = ''
  formRef.value?.clearValidate()
}

async function handleLogin() {
  if (loading.value || !configReady.value || runtimeConfigStore.loading) return
  if (captchaEnabled.value && !loginCaptcha.value) {
    loginError.value = '请输入图形验证码'
    return
  }
  const valid = await validateForm(formRef.value)
  if (!valid) return

  loading.value = true
  loginError.value = ''
  try {
    loginParams = {
      username: form.username,
      password: form.password,
      tenantCode: tenantEnabled.value ? form.tenantCode.trim() : undefined,
    }
    setLoginStage('正在验证账号')
    const result = await userStore.loginAction({ ...loginParams, ...loginCaptcha.value })

    if (result.needVerify) {
      verifyData.phone = result.data?.phone || ''
      verifyData.email = result.data?.email || ''
      verifyData.userId = result.data?.id || 0
      verifyForm.codeType = 0
      verifyForm.code = ''
      verifyVisible.value = true
      return
    }

    await completeAuthentication('登录成功')
  } catch (error: any) {
    const message = error?.message || '登录失败，请检查账号、密码和网络状态'
    loginError.value = message
  } finally {
    loading.value = false
    setLoginStage('')
    void loginCaptchaField.value?.refresh()
  }
}

async function selectVerifyMethod(codeType: number) {
  verifyForm.codeType = codeType
  verifyForm.code = ''
  await sendCode()
}

function switchMethod() {
  verifyForm.codeType = 0
  verifyForm.code = ''
}

async function sendCode() {
  if (sending.value || countdown.value > 0) return
  sending.value = true
  try {
    await getCode({ codeType: verifyForm.codeType })
    ElMessage.success('验证码已发送')
    startCountdown()
  } catch {
    ElMessage.error('发送验证码失败')
  } finally {
    sending.value = false
  }
}

function startCountdown() {
  countdown.value = 60
  if (countdownTimer) clearInterval(countdownTimer)
  countdownTimer = setInterval(() => {
    countdown.value--
    if (countdown.value <= 0) {
      clearInterval(countdownTimer!)
      countdownTimer = null
    }
  }, 1000)
}

async function handleVerify() {
  if (verifyLoading.value || verifyForm.code.length !== 6 || (captchaEnabled.value && !verifyCaptcha.value)) return

  verifyLoading.value = true
  try {
    const result = await userStore.loginAction({
      ...loginParams,
      ...verifyCaptcha.value,
      code: verifyForm.code,
      codeType: verifyForm.codeType,
    })

    if (!result.needVerify) {
      verifyVisible.value = false
      await completeAuthentication('验证成功')
    } else {
      ElMessage.error('验证失败，请重试')
    }
  } catch (error: any) {
    const message = error?.message || '验证失败，请重试'
    loginError.value = message
    ElMessage.error(message)
  } finally {
    verifyLoading.value = false
    setLoginStage('')
    if (verifyVisible.value) void verifyCaptchaField.value?.refresh()
  }
}

function cancelVerify() {
  verifyVisible.value = false
  verifyCaptcha.value = undefined
  verifyForm.codeType = 0
  verifyForm.code = ''
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

async function handleSocialLogin(providerType: string) {
  if (!configReady.value || runtimeConfigStore.loading) return
  try {
    const tenantCode = tenantEnabled.value ? form.tenantCode.trim() : ''
    const res = await getSocialAuthorizeUrl(
      providerType,
      'admin-web',
      tenantCode || undefined,
    )
    const authorizeUrl = res.data?.authorizeUrl
    if (!authorizeUrl) {
      throw new Error('未获取到授权地址')
    }
    window.location.href = authorizeUrl
  } catch (error: any) {
    ElMessage.error(error?.message || '获取第三方授权地址失败')
  }
}

async function loadSocialProviders() {
  try {
    const res = await getSocialProviders()
    socialProviders.value = res.data || []
  } catch {
    socialProviders.value = []
  }
}

async function loadRuntimeConfig() {
  configError.value = false
  configReady.value = false
  try {
    await runtimeConfigStore.loadRuntimeConfig(true)
    if (!tenantEnabled.value) form.tenantCode = ''
    loginError.value = ''
    configReady.value = true
  } catch {
    configError.value = true
  }
}

onMounted(() => {
  loadRuntimeConfig()
  loadSocialProviders()
})

onUnmounted(() => {
  if (countdownTimer) clearInterval(countdownTimer)
})
</script>

<style scoped>
.login-container {
  --login-canvas: var(--portal-canvas);
  --login-panel: var(--portal-surface);
  --login-brand-panel: var(--portal-surface-muted);
  --login-ink: var(--portal-ink);
  --login-muted: var(--portal-muted);
  --login-border: var(--portal-border);
  --login-field-border: var(--field-border);
  --login-field-bg: var(--portal-surface);
  --login-field-hover: var(--field-border-hover);
  --login-placeholder: #87938d;
  --login-soft-orange: var(--el-color-primary-light-9);
  --login-progress-border: var(--portal-border);
  --login-accent: var(--portal-orange-ink);
  --login-teal: var(--portal-teal-ink);
  --login-error-bg: #fff1f0;
  --login-error-border: #f3c4bf;
  --login-error-ink: #a12828;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100vh;
  height: 100dvh;
  padding: 72px 24px 24px;
  overflow-y: auto;
  background: var(--login-canvas);
  color: var(--login-ink);
}

html.dark .login-container {
  --login-placeholder: #9da8ad;
  --login-error-bg: rgb(185 28 28 / 14%);
  --login-error-border: rgb(248 113 113 / 35%);
  --login-error-ink: #fca5a5;
}

.login-back {
  position: absolute;
  top: 20px;
  left: 20px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--login-border);
  border-radius: var(--radius-sm);
  background: var(--login-panel);
  color: var(--login-muted);
  font-size: 13px;
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s;
}

.login-back:hover {
  color: var(--brand-text-accent);
  border-color: var(--portal-border);
  background: var(--portal-surface-muted);
}
.login-theme { position: absolute; right: 20px; top: 16px; }

/* 登录容器 */
.login-wrapper {
  display: flex;
  flex-shrink: 0;
  width: min(900px, 100%);
  min-height: min(520px, calc(100dvh - 48px));
  border-radius: var(--radius-lg);
  border: 1px solid var(--login-border);
  overflow: hidden;
  background: var(--login-panel);
  box-shadow: 0 8px 28px rgb(32 43 38 / 8%);
}

/* 左侧品牌面板 */
.login-branding {
  flex: 1;
  background: var(--login-brand-panel);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
}

.brand-content {
  text-align: center;
  color: var(--login-ink);
}

.brand-icon {
  width: 76px;
  height: 76px;
  margin: 0 auto 20px;
  display: block;
}

.brand-title {
  font-size: 30px;
  font-weight: 700;
  margin: 0 0 8px;
  letter-spacing: 0;
}

.brand-title::after {
  content: '';
  display: block;
  width: 44px;
  height: 2px;
  margin: 14px auto 0;
  border-radius: 2px;
  background: var(--brand-teal);
}

.brand-desc {
  font-size: 16px;
  color: var(--login-muted);
  margin: 14px 0 30px;
}

.brand-features {
  text-align: left;
  display: inline-block;
}

.feature-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  font-size: 14px;
  color: var(--login-ink);
}

.feature-item .el-icon {
  color: var(--login-teal);
}

/* 登录卡片 */
.login-card {
  width: 400px;
  flex: 0 0 400px;
  border-radius: 0;
  border: none;
  background: var(--login-panel);
}

.login-card :deep(.el-card__body) {
  background: var(--login-panel);
  color: var(--login-ink);
}

.login-card :deep(.el-card__body) {
  display: flex;
  min-height: 100%;
  flex-direction: column;
  justify-content: center;
  padding: 40px;
}

.login-header {
  margin-bottom: 32px;
}

.login-title {
  margin: 0 0 8px;
  font-size: 26px;
  font-weight: 700;
  color: var(--login-ink);
}

.login-subtitle {
  margin: 0;
  font-size: 14px;
  color: var(--login-muted);
}

.login-btn {
  width: 100%;
  height: 44px;
  font-size: 16px;
  border-radius: var(--radius-md);
  font-weight: 600;
  box-shadow: 0 2px 6px rgb(154 52 18 / 16%);
}

.login-progress {
  margin-top: 12px;
  padding: 14px;
  border: 1px solid var(--login-progress-border);
  border-radius: var(--radius-md);
  background: var(--login-soft-orange);
  color: var(--login-accent);
  font-size: 13px;
}

.login-progress__heading {
  display: flex;
  align-items: center;
  gap: 8px;
}

.login-progress__heading small {
  margin-left: auto;
  color: var(--login-muted);
  font-size: 11px;
}

.login-progress__steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}

.login-progress__steps li {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 5px;
  color: var(--login-muted);
  font-size: 11px;
  white-space: nowrap;
}

.login-progress__steps li.is-active {
  color: var(--login-accent);
}

.login-progress__steps li.is-done {
  color: var(--login-teal);
}

.login-progress__index {
  display: inline-flex;
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  align-items: center;
  justify-content: center;
  border: 1px solid currentColor;
  border-radius: 50%;
  font-size: 10px;
}

.login-failure {
  margin-top: 12px;
  padding: 14px;
  border: 1px solid var(--login-error-border);
  border-radius: var(--radius-md);
  background: var(--login-error-bg);
}

.login-failure__message {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  color: var(--login-error-ink);
}

.login-failure__message strong {
  display: block;
  font-size: 13px;
}

.login-failure__message p {
  margin: 3px 0 0;
  color: var(--login-muted);
  font-size: 12px;
  line-height: 1.5;
}

.login-failure__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

.login-stage__spinner {
  width: 13px;
  height: 13px;
  border: 2px solid rgb(249 115 22 / 24%);
  border-top-color: var(--brand-orange);
  border-radius: 50%;
  animation: login-stage-spin 0.75s linear infinite;
}

@keyframes login-stage-spin {
  to { transform: rotate(360deg); }
}

.login-card :deep(.el-input__wrapper) {
  background: var(--login-field-bg);
  box-shadow: 0 0 0 1px var(--login-field-border) inset;
}

.login-card :deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px var(--login-field-hover) inset;
}

.login-card :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px var(--el-color-primary) inset, var(--focus-ring);
}

.login-card :deep(.el-input__inner) {
  color: var(--login-ink);
}

.login-card :deep(.el-input__inner::placeholder) {
  color: var(--login-placeholder);
}

.login-card :deep(.el-input__prefix-inner),
.login-card :deep(.el-input__suffix-inner) {
  color: var(--login-muted);
}

.login-card :deep(.el-form-item__error) {
  color: var(--login-error-ink);
}

/* 验证码弹窗样式 */
.social-login-section {
  margin-top: 12px;
}

.social-divider {
  position: relative;
  margin: 8px 0 16px;
  text-align: center;
  color: var(--login-muted);
  font-size: 13px;
}

.social-divider::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  right: 0;
  height: 1px;
  background: var(--login-border);
}

.social-divider span {
  position: relative;
  padding: 0 12px;
  background: var(--login-panel);
}

.social-provider-list {
  display: flex;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}

.verify-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background: var(--el-color-warning-light-9);
  border-radius: 8px;
  color: var(--el-color-warning);
  font-size: 14px;
  margin-bottom: 20px;
}

.verify-label {
  font-size: 14px;
  color: var(--text-regular);
  margin-bottom: 12px;
}
.verify-label strong {
  color: var(--text-primary);
}

.verify-methods {
  display: flex;
  flex-direction: column;
}

.verify-method-btn {
  width: 100%;
  height: 50px;
  margin: 0 0 10px;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: flex-start;
}

.code-input-row {
  display: flex;
  gap: 10px;
  width: 100%;
}
.code-input-row .el-input {
  flex: 1;
}

.verify-btn {
  width: 100%;
}

.switch-btn {
  margin-left: 8px;
  font-size: 13px;
}

.verify-code-area {
  padding-top: 4px;
}

/* 响应式布局 */
@media (max-width: 768px) {
  .login-container {
    align-items: flex-start;
    padding: 16px;
    padding-top: 60px;
  }

  .login-back {
    top: 14px;
    left: 16px;
  }

  .login-wrapper {
    flex-direction: column;
    min-height: auto;
  }
  .login-branding {
    min-height: 112px;
    flex: 0 0 auto;
    padding: 20px 24px;
  }

  .brand-content {
    display: grid;
    width: 100%;
    grid-template-columns: 48px minmax(0, 1fr);
    grid-template-rows: auto auto;
    align-items: center;
    column-gap: 14px;
    text-align: left;
  }

  .brand-icon {
    width: 48px;
    height: 48px;
    grid-row: 1 / 3;
    margin: 0;
  }

  .brand-title::after {
    display: none;
  }

  .brand-title {
    align-self: end;
    margin: 0;
    font-size: 22px;
  }

  .brand-desc {
    align-self: start;
    margin: 2px 0 0;
    font-size: 13px;
  }

  .brand-features {
    display: none;
  }
  .login-card {
    width: 100%;
    flex-basis: auto;
  }

  .login-card :deep(.el-card__body) {
    padding: 28px 24px;
  }
}

@media (max-width: 480px) {
  .login-container {
    align-items: flex-start;
    padding: 56px 0 0;
  }

  .login-back {
    top: 12px;
    left: 12px;
  }

  .login-wrapper {
    width: 100%;
    min-height: auto;
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }

  .login-card :deep(.el-card__body) {
    padding: 28px 20px;
  }

  .login-header {
    margin-bottom: 24px;
  }

  .login-title {
    font-size: 22px;
  }
}

.login-container > .site-footer { flex-shrink: 0; }
@media (max-height: 850px) {
  .login-container { justify-content: flex-start; }
}
</style>
