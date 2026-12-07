<template>
  <div class="header">
    <div class="header-left">
      <el-tooltip :content="sidebarToggleLabel" placement="bottom">
        <el-button
          text
          circle
          class="collapse-btn"
          :icon="sidebarToggleIcon"
          :aria-label="sidebarToggleLabel"
          @click="emit('toggleSidebar')"
        />
      </el-tooltip>
      <button v-if="props.mobile || !appStore.showLogo" type="button" class="console-identity" aria-label="返回管理工作台" @click="router.push('/home')">
        <img src="/core-mark.svg" alt="" class="console-identity__logo" />
        <span class="console-identity__copy">
          <strong>
            <span class="console-identity__full">管理工作台</span>
            <span class="console-identity__short">工作台</span>
          </strong>
          <small>Miosen Core</small>
        </span>
      </button>
      <span v-if="props.mobile || !appStore.showLogo" class="header-divider" aria-hidden="true" />
      <el-breadcrumb v-if="appStore.showBreadcrumb" separator="/">
        <el-breadcrumb-item v-for="item in breadcrumbs" :key="item">
          {{ item }}
        </el-breadcrumb-item>
      </el-breadcrumb>
    </div>
    <div class="header-right">
      <el-tooltip :content="fullscreenLabel" placement="bottom">
        <el-button
          text
          circle
          class="header-action-button mobile-secondary-action"
          :icon="FullScreen"
          :aria-label="fullscreenLabel"
          @click="toggleFullscreen"
        />
      </el-tooltip>

      <GlobalNavigationSearch />
      <ExportTaskPanel />

      <el-tooltip :content="appStore.isDark ? '切换到亮色模式' : '切换到暗色模式'" placement="bottom">
        <el-button
          text
          circle
          class="header-action-button mobile-secondary-action"
          :aria-label="appStore.isDark ? '切换到亮色模式' : '切换到暗色模式'"
          @click="appStore.toggleTheme"
        >
          <el-icon>
            <Moon v-if="!appStore.isDark" />
            <Sunny v-else />
          </el-icon>
        </el-button>
      </el-tooltip>

      <el-tooltip content="偏好设置" placement="bottom">
        <el-button
          text
          circle
          class="header-action-button mobile-secondary-action"
          :icon="Setting"
          aria-label="偏好设置"
          @click="appStore.prefDialogVisible = true"
        />
      </el-tooltip>

      <NotificationBell />

      <el-dropdown trigger="click" @command="handleCommand">
        <button type="button" class="user-info" :aria-label="`${displayName}，打开账户菜单`">
          <el-avatar :size="32" :src="avatarDisplayUrl" class="user-avatar">
            {{ displayName.charAt(0) }}
          </el-avatar>
          <span class="username">{{ displayName }}</span>
          <el-icon class="arrow-icon"><ArrowDown /></el-icon>
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="person">
              <el-icon><User /></el-icon>个人信息
            </el-dropdown-item>
            <el-dropdown-item command="password">
              <el-icon><Lock /></el-icon>修改密码
            </el-dropdown-item>
            <el-dropdown-item command="preferences">
              <el-icon><Setting /></el-icon>偏好设置
            </el-dropdown-item>
            <el-dropdown-item v-if="props.mobile" command="theme">
              <el-icon><Sunny v-if="appStore.isDark" /><Moon v-else /></el-icon>{{ appStore.isDark ? '切换到亮色模式' : '切换到暗色模式' }}
            </el-dropdown-item>
            <el-dropdown-item divided command="logout">
              <el-icon><SwitchButton /></el-icon>退出登录
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </div>

  <PreferencesDialog v-model="appStore.prefDialogVisible" />
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Fold, Expand, ArrowDown, FullScreen, Moon, Sunny, User, Lock, SwitchButton, Setting } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useAppStore, useUserStore } from '@/stores'
import NotificationBell from '@/components/business/NotificationBell.vue'
import ExportTaskPanel from '@/components/ExportTaskPanel.vue'
import GlobalNavigationSearch from './GlobalNavigationSearch.vue'
import PreferencesDialog from './PreferencesDialog.vue'
import { resolveFileUrl } from '@/utils/fileUrl'
import request from '@/utils/request'

const props = defineProps<{
  mobile: boolean
  mobileSidebarOpen: boolean
}>()

const emit = defineEmits<{
  toggleSidebar: []
}>()

const appStore = useAppStore()
const userStore = useUserStore()
const route = useRoute()
const router = useRouter()

const userInfo = computed(() => userStore.userInfo)
const avatarSource = computed(() => resolveFileUrl(userInfo.value?.avatarUrl || userInfo.value?.avatar))
const avatarDisplayUrl = ref('')
const displayName = computed(() => userInfo.value?.nickname || userInfo.value?.username || '用户')
const sidebarExpanded = computed(() => props.mobile ? props.mobileSidebarOpen : !appStore.sidebarCollapsed)
const sidebarToggleIcon = computed(() => sidebarExpanded.value ? Fold : Expand)
const sidebarToggleLabel = computed(() => sidebarExpanded.value ? '收起导航' : '展开导航')
const isFullscreen = ref(false)
const fullscreenLabel = computed(() => isFullscreen.value ? '退出全屏' : '全屏')
let avatarRequestSequence = 0
let avatarObjectUrl = ''

const breadcrumbs = computed(() => {
  const matched = route.matched.filter(item => item.meta?.title)
  return matched.map(item => item.meta.title as string)
})

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen()
    } else {
      await document.exitFullscreen()
    }
    isFullscreen.value = Boolean(document.fullscreenElement)
  } catch {
    ElMessage.warning('无法切换全屏，请检查浏览器权限')
  }
}

function syncFullscreenState() {
  isFullscreen.value = Boolean(document.fullscreenElement)
}

function revokeAvatarObjectUrl() {
  if (!avatarObjectUrl) return
  URL.revokeObjectURL(avatarObjectUrl)
  avatarObjectUrl = ''
}

async function loadAvatar(source: string) {
  const requestSequence = ++avatarRequestSequence
  revokeAvatarObjectUrl()
  avatarDisplayUrl.value = ''
  if (!source) return

  let url: URL
  try {
    url = new URL(source, window.location.origin)
  } catch {
    avatarDisplayUrl.value = source
    return
  }

  const needsAuthenticatedRequest =
    url.origin === window.location.origin && url.pathname.startsWith('/common/file/')

  // 第三方对象存储通常使用签名 URL，直接交给浏览器加载即可。
  if (!needsAuthenticatedRequest) {
    avatarDisplayUrl.value = source
    return
  }

  try {
    const response = await request({
      url: `${url.pathname}${url.search}`,
      method: 'get',
      responseType: 'blob',
      meta: { silent: true },
    })
    if (requestSequence !== avatarRequestSequence) return
    const blob = response?.data
    if (!(blob instanceof Blob) || blob.size === 0) return
    avatarObjectUrl = URL.createObjectURL(blob)
    avatarDisplayUrl.value = avatarObjectUrl
  } catch {
    // 头像加载失败不影响业务，ElAvatar 会显示姓名首字。
  }
}

function handleCommand(command: string) {
  switch (command) {
    case 'person':
      router.push('/person')
      break
    case 'password':
      router.push('/password')
      break
    case 'preferences':
      appStore.prefDialogVisible = true
      break
    case 'theme':
      appStore.toggleTheme()
      break
    case 'logout':
      void userStore.logout()
      break
  }
}

watch(avatarSource, source => void loadAvatar(source), { immediate: true })

onMounted(() => document.addEventListener('fullscreenchange', syncFullscreenState))
onUnmounted(() => {
  avatarRequestSequence += 1
  revokeAvatarObjectUrl()
  document.removeEventListener('fullscreenchange', syncFullscreenState)
})
</script>

<style scoped>
.header {
  height: var(--header-height);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  border-bottom: 1px solid var(--header-border);
  background: var(--header-bg);
  flex-shrink: 0;
  position: relative;
  z-index: 10;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.console-identity {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
  padding: 4px 6px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  cursor: pointer;
}

.console-identity:hover {
  background: var(--el-color-primary-light-9);
}

.console-identity:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.console-identity__logo {
  width: 27px;
  height: 27px;
  flex: 0 0 27px;
}

.console-identity__copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.15;
}

.console-identity__copy strong {
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 650;
  white-space: nowrap;
}

.console-identity__short {
  display: none;
}

.console-identity__copy small {
  margin-top: 2px;
  color: var(--text-secondary);
  font-size: 10px;
  letter-spacing: 0;
  white-space: nowrap;
}

.header-divider {
  width: 1px;
  height: 22px;
  background: var(--border-light);
}

.collapse-btn {
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  margin: 0;
  font-size: 20px;
  color: var(--text-regular);
  transition: color 0.2s;
}
.collapse-btn:hover {
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 4px;
}

.portal-entry {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  margin-right: 4px;
  padding: 0 12px 0 8px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--card-bg);
  color: var(--text-regular);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: color var(--motion-fast) var(--motion-ease), border-color var(--motion-fast) var(--motion-ease), background-color var(--motion-fast) var(--motion-ease);
}

.portal-entry:hover {
  border-color: var(--el-color-primary-light-5);
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary-dark-2);
}

.portal-entry:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.portal-entry__icon {
  font-size: 15px;
}

.header-action-button {
  width: 36px;
  height: 36px;
  margin: 0;
  font-size: 19px;
  color: var(--text-regular);
}
.header-action-button:hover {
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 4px 8px;
  border: 0;
  border-radius: var(--radius-md);
  color: inherit;
  background: transparent;
  cursor: pointer;
  transition: background-color var(--motion-fast) var(--motion-ease);
}
.user-info:hover {
  background: var(--el-color-primary-light-9);
}

.user-avatar {
  background: var(--admin-action-bg);
  color: var(--admin-action-text);
  font-size: 14px;
  font-weight: 600;
}

.username {
  font-size: 14px;
  color: var(--text-primary);
  max-width: 100px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.arrow-icon {
  font-size: 12px;
  color: var(--text-secondary);
}

.user-info:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}

@media (max-width: 768px) {
  .header {
    padding: 0 8px;
  }

  .header-left {
    min-width: 0;
    gap: 4px;
  }

  .header-left :deep(.el-breadcrumb),
  .header-divider,
  .portal-entry span,
  .mobile-secondary-action,
  .username,
  .arrow-icon {
    display: none;
  }

  .console-identity {
    gap: 5px;
    padding: 3px;
  }

  .console-identity__copy small {
    display: none;
  }

  .console-identity__copy strong {
    font-size: 12px;
  }

  .user-info {
    padding: 4px;
  }
}

@media (max-width: 480px) {
  .portal-entry {
    display: none;
  }

  .console-identity__full {
    display: none;
  }

  .console-identity__short {
    display: inline;
  }
}

@media (max-width: 360px) {
  .console-identity__copy {
    display: none;
  }
}
</style>
