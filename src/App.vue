<template>
  <router-view />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useAppStore, useRuntimeConfigStore } from '@/stores'
import { getToken } from '@/utils/auth'

const RUNTIME_CONFIG_POLL_INTERVAL = 60_000

const appStore = useAppStore()
const runtimeConfigStore = useRuntimeConfigStore()
let runtimeConfigTimer: ReturnType<typeof setInterval> | null = null
let reloadingForModeChange = false

document.documentElement.classList.toggle('dark', appStore.isDark)

async function refreshRuntimeConfig() {
  const previousMode = runtimeConfigStore.initialized
    ? runtimeConfigStore.tenantEnabled
    : null

  try {
    await runtimeConfigStore.loadRuntimeConfig(true)
  } catch {
    return
  }

  if (previousMode === null
    || previousMode === runtimeConfigStore.tenantEnabled
    || !getToken()
    || reloadingForModeChange) {
    return
  }

  // 重新进入路由守卫，按照当前生效的部署模式重新检查菜单、路由和令牌。
  reloadingForModeChange = true
  window.location.reload()
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    void refreshRuntimeConfig()
  }
}

onMounted(() => {
  void refreshRuntimeConfig()
  runtimeConfigTimer = setInterval(() => {
    void refreshRuntimeConfig()
  }, RUNTIME_CONFIG_POLL_INTERVAL)
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

onUnmounted(() => {
  if (runtimeConfigTimer) clearInterval(runtimeConfigTimer)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})
</script>
