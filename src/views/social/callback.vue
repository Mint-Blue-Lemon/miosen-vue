<template>
  <main class="social-callback-page">
    <section class="social-callback-panel" aria-live="polite">
      <el-icon v-if="loading" class="callback-icon is-loading"><Loading /></el-icon>
      <el-icon v-else-if="errorMessage" class="callback-icon error"><CircleCloseFilled /></el-icon>
      <el-icon v-else class="callback-icon success"><SuccessFilled /></el-icon>
      <h1>{{ pageTitle }}</h1>
      <p>{{ message }}</p>
      <el-button v-if="errorMessage" type="primary" @click="goBack">
        {{ returnButtonLabel }}
      </el-button>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { CircleCloseFilled, Loading, SuccessFilled } from '@element-plus/icons-vue'
import { usePermissionStore, useRuntimeConfigStore, useUserStore } from '@/stores'
import { setTokenData } from '@/utils/auth'
import { exchangeSocialLogin, type SocialLoginData } from '@/api/common/social'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const permissionStore = usePermissionStore()
const runtimeConfigStore = useRuntimeConfigStore()

const loading = shallowRef(true)
const errorMessage = shallowRef('')
const successMessage = shallowRef('')

const isBindingCallback = computed(() => {
  const action = String(route.query.action || '').toUpperCase()
  const status = String(route.query.status || '').toUpperCase()
  return action === 'BIND' || status === 'BIND_SUCCESS'
})
const pageTitle = computed(() => (isBindingCallback.value ? '第三方账号绑定' : '第三方登录'))
const returnButtonLabel = computed(() => (isBindingCallback.value ? '返回个人中心' : '返回登录页'))

const message = computed(() => {
  if (loading.value) {
    return isBindingCallback.value
      ? '正在处理绑定结果，请稍候…'
      : '正在处理登录结果，请稍候…'
  }
  if (errorMessage.value) return errorMessage.value
  return successMessage.value || (isBindingCallback.value
    ? '绑定成功，正在跳转…'
    : '登录成功，正在跳转…')
})

async function bootstrapLogin({ token, refreshToken, expiresIn }: SocialLoginData) {
  setTokenData({ token, refreshToken, expiresIn })
  userStore.token = token
  await userStore.getInfo()
  const accessRoutes = await permissionStore.generateRoutes(userStore.menus)
  accessRoutes.forEach(routeRecord => router.addRoute('Layout', routeRecord))
  await runtimeConfigStore.loadRuntimeConfig()
  permissionStore.setGeneratedTenantEnabled(runtimeConfigStore.tenantEnabled)
}

async function handleCallbackResult() {
  const bindToken = String(route.query.bindToken || '')
  const providerType = String(route.query.providerType || '')
  const status = String(route.query.status || '')
  const error = String(route.query.error || '')
  const errorMessageQuery = String(route.query.message || '')

  if (error) throw new Error(errorMessageQuery || error)

  if (status === 'BIND_SUCCESS') {
    successMessage.value = '第三方账号绑定成功，正在返回个人中心…'
    ElMessage.success('第三方账号绑定成功')
    await router.replace({
      path: '/person',
      query: { socialBound: providerType },
    })
    return
  }

  if (bindToken) {
    await router.replace({
      path: '/social/bind-account',
      query: { bindToken, providerType },
    })
    return
  }

  const ticket = typeof route.query.ticket === 'string' ? route.query.ticket : ''
  if (!ticket) throw new Error('登录凭证无效，请重新授权')
  await router.replace({ path: route.path })
  const { data } = await exchangeSocialLogin(ticket)
  if (!data?.login?.token) throw new Error('登录凭证无效，请重新授权')
  await bootstrapLogin(data.login)
  successMessage.value = '登录成功，正在进入系统…'
  await router.replace(data.profileRequired ? '/person?onboarding=1' : '/home')
}

function goBack() {
  router.replace(isBindingCallback.value ? '/person' : '/login')
}

onMounted(async () => {
  try {
    await handleCallbackResult()
  } catch (error: any) {
    errorMessage.value = error?.message || '第三方登录处理失败'
    ElMessage.error(errorMessage.value)
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.social-callback-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: #f4f6f8;
}

.social-callback-panel {
  width: min(420px, 100%);
  padding: 40px 32px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  background: var(--el-bg-color);
  text-align: center;
  box-shadow: 0 12px 32px rgb(15 23 42 / 8%);
}

.social-callback-panel h1 {
  margin: 16px 0 8px;
  font-size: 22px;
  letter-spacing: 0;
}

.social-callback-panel p {
  margin: 0 0 24px;
  color: var(--el-text-color-secondary);
  line-height: 1.6;
}

.callback-icon {
  font-size: 44px;
  color: var(--el-color-primary);
}

.callback-icon.error {
  color: var(--el-color-danger);
}

.callback-icon.success {
  color: var(--el-color-success);
}
</style>
