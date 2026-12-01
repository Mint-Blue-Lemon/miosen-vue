<template>
  <!-- 只渲染后端返回的有效页面节点。 -->
  <template v-if="!isAccessibleMenuNode(menu, accessOptions)" />

  <!-- 页面可以拥有子页面：点击标题进入页面，点击箭头展开子页面。 -->
  <el-sub-menu
    v-else-if="visibleChildren.length"
    :index="String(menu.id)"
    class="sidebar-menu-node"
    :class="{ 'is-own-page-active': isOwnPageActive }"
    :style="menuLevelStyle"
  >
    <template #title>
      <RouterLink
        v-if="isRoutablePage"
        class="sidebar-page-link"
        :to="menuRoutePath!"
        @click.stop
      >
        <el-icon class="sidebar-menu-icon">
          <component v-if="menu.icon" :is="menu.icon" />
        </el-icon>
        <span class="sidebar-menu-label">{{ menu.name }}</span>
      </RouterLink>
      <template v-else>
        <el-icon class="sidebar-menu-icon">
          <component v-if="menu.icon" :is="menu.icon" />
        </el-icon>
        <span class="sidebar-menu-label">{{ menu.name }}</span>
      </template>
    </template>
    <SidebarMenuItem
      v-for="child in visibleChildren"
      :key="child.id"
      :menu="child"
      :level="level + 1"
      :active-path="activePath"
      :access-options="accessOptions"
    />
  </el-sub-menu>

  <!-- 叶子节点 -> 菜单项 -->
  <el-menu-item
    v-else-if="menuRoutePath"
    class="sidebar-menu-node"
    :index="menuRoutePath"
    :style="menuLevelStyle"
  >
    <el-icon class="sidebar-menu-icon">
      <component v-if="menu.icon" :is="menu.icon" />
    </el-icon>
    <template #title><span class="sidebar-menu-label">{{ menu.name }}</span></template>
  </el-menu-item>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import {
  getMenuRoutePath,
  getMenuType,
  isAccessibleMenuNode,
  type MenuTreeNode,
  type MenuAccessOptions,
} from '@/router/menuTree'

const props = withDefaults(defineProps<{
  menu: MenuTreeNode
  level?: number
  activePath?: string
  accessOptions?: MenuAccessOptions
}>(), {
  level: 1,
  activePath: '',
  accessOptions: () => ({ includeHidden: false }),
})

const visibleChildren = computed(() =>
  props.menu.children?.filter((child) =>
    isAccessibleMenuNode(child, props.accessOptions),
  ) || [],
)
const menuRoutePath = computed(() => getMenuRoutePath(props.menu))
const menuLevelStyle = computed(() => ({
  '--sidebar-menu-node-padding': `${props.level * 20}px`,
}))
const isRoutablePage = computed(() =>
  getMenuType(props.menu) === 'C' && Boolean(menuRoutePath.value),
)
const isOwnPageActive = computed(() =>
  isRoutablePage.value && menuRoutePath.value === props.activePath,
)
</script>

<style scoped>
.sidebar-page-link {
  display: flex;
  align-items: center;
  align-self: stretch;
  flex: 1;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

:deep(.el-sub-menu.is-own-page-active > .el-sub-menu__title) {
  color: var(--sidebar-active-text) !important;
  background: var(--sidebar-active-bg) !important;
  position: relative;
}

:deep(.el-sub-menu.is-own-page-active > .el-sub-menu__title::before) {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: 3px;
  border-radius: 0 2px 2px 0;
  background: var(--sidebar-active-text);
}
</style>
