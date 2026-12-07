<template>
  <aside
    class="sidebar"
    :class="{
      'is-collapse': isCollapsed,
      'is-mobile': props.mobile,
      'is-mobile-open': props.mobileOpen,
    }"
    aria-label="主导航"
    :aria-hidden="props.mobile && !props.mobileOpen"
    :inert="props.mobile && !props.mobileOpen ? true : undefined"
  >
    <!-- 标识区域 -->
    <div v-if="appStore.showLogo" class="logo-container">
      <img src="/core-mark.svg" alt="" class="logo-icon" />
      <transition name="fade">
        <span v-show="!isCollapsed" class="logo-title">Miosen Core</span>
      </transition>
    </div>

    <!-- 菜单 -->
    <el-scrollbar class="menu-scrollbar">
      <el-menu
        ref="sidebarMenu"
        :default-active="currentPath"
        :default-openeds="activeMenuIds"
        :collapse="isCollapsed"
        :collapse-transition="false"
        router
        class="sidebar-menu"
        @select="emit('navigate')"
      >
        <!-- 首页 -->
        <el-menu-item index="/home">
          <el-icon><HomeFilled /></el-icon>
          <template #title>首页</template>
        </el-menu-item>

        <!-- 动态菜单（递归渲染，支持无限层级） -->
        <SidebarMenuItem
          v-for="menu in menuTree"
          :key="menu.id"
          :menu="menu"
          :level="1"
          :active-path="currentPath"
          :access-options="accessOptions"
        />
      </el-menu>
    </el-scrollbar>
  </aside>
</template>

<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { HomeFilled } from '@element-plus/icons-vue'
import type { MenuInstance } from 'element-plus'
import { useAppStore, useUserStore } from '@/stores'
import { buildNavigationMenuTree, getActiveMenuIds, type MenuAccessOptions } from '@/router/menuTree'
import SidebarMenuItem from './SidebarMenuItem.vue'

const props = withDefaults(defineProps<{
  mobile?: boolean
  mobileOpen?: boolean
}>(), {
  mobile: false,
  mobileOpen: false,
})

const emit = defineEmits<{
  navigate: []
}>()

const appStore = useAppStore()
const userStore = useUserStore()
const route = useRoute()

const currentPath = computed(() => route.path)
const isCollapsed = computed(() => !props.mobile && appStore.sidebarCollapsed)
const sidebarMenu = useTemplateRef<MenuInstance>('sidebarMenu')
const accessOptions: MenuAccessOptions = { includeHidden: false }

const menuTree = computed(() => {
  const menus = userStore.menus
  if (!menus || !menus.length) return []
  return buildNavigationMenuTree(menus, accessOptions)
})
const activeMenuIds = computed(() => getActiveMenuIds(menuTree.value, currentPath.value))

// Element Plus 只在初始化时读取 default-openeds，路由或菜单异步变化后需要主动打开祖先节点。
watch([activeMenuIds, isCollapsed], async () => {
  if (isCollapsed.value) return
  await nextTick()
  for (const menuId of activeMenuIds.value) {
    sidebarMenu.value?.open(menuId)
  }
}, { immediate: true })
</script>

<style scoped>
.sidebar {
  width: var(--sidebar-width);
  height: 100vh;
  background: var(--sidebar-bg);
  border-right: 1px solid var(--border-color);
  transition: width var(--motion-base) var(--motion-ease);
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
}
.sidebar.is-collapse {
  width: var(--sidebar-collapsed-width);
}

.sidebar.is-collapse .logo-container {
  justify-content: center;
  padding: 0;
}

.sidebar.is-mobile {
  position: fixed;
  z-index: 2001;
  top: 0;
  bottom: 0;
  left: 0;
  width: min(var(--sidebar-width), calc(100vw - 52px));
  visibility: hidden;
  transform: translateX(-100%);
  transition: transform var(--transition-duration);
}

.sidebar.is-mobile.is-mobile-open {
  visibility: visible;
  transform: translateX(0);
  box-shadow: 8px 0 24px rgb(0 0 0 / 18%);
}

/* 标识区域 */
.logo-container {
  height: var(--header-height);
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;
  padding: 0 20px;
  background: var(--sidebar-logo-bg);
  border-bottom: 1px solid var(--sidebar-logo-border);
  flex-shrink: 0;
}
.logo-icon {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
}
.logo-title {
  color: var(--sidebar-logo-text);
  font-size: 17px;
  font-weight: 650;
  white-space: nowrap;
  letter-spacing: 0;
}

/* 菜单滚动区域 */
.menu-scrollbar {
  flex: 1;
  padding-block: 12px;
}

/* 菜单样式 */
.sidebar-menu {
  border-right: none !important;
  background: transparent !important;
}

/* 移除 Element Plus 默认背景 */
.sidebar-menu:not(.el-menu--collapse) {
  width: 100%;
}

:deep(.el-menu-item),
:deep(.el-sub-menu__title) {
  color: var(--sidebar-text) !important;
  width: auto;
  height: var(--control-height);
  font-size: var(--font-sm);
  margin: 2px 10px;
  border-radius: var(--radius-sm);
  line-height: var(--control-height);
  transition: color var(--motion-fast) var(--motion-ease), background-color var(--motion-fast) var(--motion-ease), box-shadow var(--motion-fast) var(--motion-ease);
}

:deep(.el-menu-item:hover),
:deep(.el-sub-menu__title:hover) {
  background: var(--sidebar-hover-bg) !important;
  color: var(--sidebar-hover-text) !important;
}

:deep(.el-menu-item.is-active) {
  background: var(--sidebar-active-bg) !important;
  color: var(--sidebar-active-text) !important;
  box-shadow: inset 2px 0 0 var(--el-color-primary);
  font-weight: 600;
}

:deep(.el-menu-item:focus-visible),
:deep(.el-sub-menu__title:focus-visible) {
  outline: 2px solid var(--sidebar-focus-color);
  outline-offset: 2px;
}

:deep(.el-sub-menu .el-menu-item) {
  min-width: auto;
}

.sidebar-menu:not(.el-menu--collapse) :deep(.el-menu-item.sidebar-menu-node),
.sidebar-menu:not(.el-menu--collapse) :deep(.el-sub-menu.sidebar-menu-node > .el-sub-menu__title) {
  padding-left: var(--sidebar-menu-node-padding) !important;
}

:deep(.el-sub-menu .el-menu) {
  padding: 2px 0;
  background: transparent !important;
}

:deep(.el-menu--collapse .el-sub-menu__title span),
:deep(.el-menu--collapse .el-sub-menu__title .el-sub-menu__icon-arrow) {
  display: none;
}

/* 图标间距 */
:deep(.el-menu-item .el-icon),
:deep(.el-sub-menu__title .el-icon) {
  font-size: 18px;
  margin-right: 8px;
}

:deep(.el-menu--collapse .el-menu-item),
:deep(.el-menu--collapse .el-sub-menu__title) {
  margin-right: 10px;
  margin-left: 10px;
}

/* 过渡效果 */
.fade-enter-active,
.fade-leave-active {
  transition: opacity var(--motion-fast) var(--motion-ease);
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
