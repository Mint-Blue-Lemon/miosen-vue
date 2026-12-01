<template>
  <div class="app-wrapper">
    <AppSidebar
      :mobile="isMobile"
      :mobile-open="mobileSidebarOpen"
      @navigate="closeMobileSidebar"
    />
    <button
      v-if="isMobile && mobileSidebarOpen"
      type="button"
      class="sidebar-backdrop"
      aria-label="关闭导航"
      @click="closeMobileSidebar"
    />
    <div class="main-container" :class="{ 'sidebar-collapsed': appStore.sidebarCollapsed }">
      <AppHeader
        :mobile="isMobile"
        :mobile-sidebar-open="mobileSidebarOpen"
        @toggle-sidebar="toggleSidebar"
      />
      <TagsView v-if="appStore.showTagsView" />
      <Watermark v-if="appStore.showWatermark">
        <AppMain />
      </Watermark>
      <AppMain v-else />
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppSidebar from './components/AppSidebar.vue'
import AppHeader from './components/AppHeader.vue'
import TagsView from './components/TagsView.vue'
import AppMain from './components/AppMain.vue'
import Watermark from '@/components/common/Watermark.vue'
import { useAppStore } from '@/stores'
import { useMobileSidebar } from './composables/useMobileSidebar'
import { isComposingEvent, isEditableTarget } from '@/utils/keyboard'

const appStore = useAppStore()
const router = useRouter()
const {
  isMobile,
  mobileSidebarOpen,
  toggleMobileSidebar,
  closeMobileSidebar,
} = useMobileSidebar()

function toggleSidebar() {
  if (isMobile.value) {
    toggleMobileSidebar()
    return
  }
  appStore.toggleSidebar()
}

watch(() => router.currentRoute.value.fullPath, closeMobileSidebar)

// 键盘快捷键
function handleKeydown(e: KeyboardEvent) {
  if (e.defaultPrevented || isComposingEvent(e) || e.repeat) return

  if (e.key === 'Escape' && mobileSidebarOpen.value) {
    e.preventDefault()
    closeMobileSidebar()
    nextTick(() => document.querySelector<HTMLButtonElement>('.collapse-btn')?.focus())
    return
  }

  const isInput = isEditableTarget(e.target)

  // Ctrl+B：切换侧边栏
  if (!isInput && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
    e.preventDefault()
    toggleSidebar()
    return
  }

  // Ctrl+,：打开偏好设置
  if (!isInput && (e.ctrlKey || e.metaKey) && e.key === ',') {
    e.preventDefault()
    appStore.prefDialogVisible = true
    return
  }

  // 输入框获得焦点时跳过其余快捷键
  if (isInput) return

  // F11：切换全屏
  if (e.key === 'F11') {
    e.preventDefault()
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen()
    } else {
      document.exitFullscreen()
    }
  }
}

onMounted(() => document.addEventListener('keydown', handleKeydown))
onUnmounted(() => document.removeEventListener('keydown', handleKeydown))
</script>

<style scoped>
.app-wrapper {
  display: flex;
  width: 100%;
  height: 100vh;
  height: 100dvh;
}

.main-container {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  overflow: hidden;
  transition: margin-left var(--transition-duration);
}

.sidebar-backdrop {
  position: fixed;
  z-index: 2000;
  inset: 0 0 0 min(var(--sidebar-width), calc(100vw - 52px));
  padding: 0;
  border: 0;
  background: rgb(0 0 0 / 45%);
  cursor: pointer;
}
</style>
