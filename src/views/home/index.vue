<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import { Search, Setting, User } from '@element-plus/icons-vue'
import { buildNavigationCommands, filterNavigationCommands, type NavigationCommand } from '@/router/navigationCommands'
import { useAppStore, useUserStore } from '@/stores'
import NavigationSection from './components/NavigationSection.vue'

const user = useUserStore()
const app = useAppStore()
const query = shallowRef('')
const pages = computed(() => buildNavigationCommands(user.menus).filter(page => page.path !== '/home'))
const displayName = computed(() => user.userInfo.nickname || user.userInfo.username || '用户')
const filteredPages = computed(() => filterNavigationCommands(pages.value, query.value, pages.value.length))
const groups = computed(() => {
  const result = new Map<string, NavigationCommand[]>()
  for (const page of filteredPages.value) {
    const separator = page.breadcrumb.lastIndexOf(' / ')
    const title = separator < 0 ? '可用页面' : page.breadcrumb.slice(0, separator)
    const entries = result.get(title) ?? []
    entries.push(page)
    result.set(title, entries)
  }
  return [...result].map(([title, entries]) => ({ title, pages: entries }))
})
</script>

<template>
  <section class="workbench" aria-labelledby="workbench-heading">
    <header class="workbench-heading">
      <div>
        <h1 id="workbench-heading">管理工作台</h1>
        <p>{{ displayName }}<span class="workbench-separator" aria-hidden="true">/</span>{{ pages.length }} 个可用页面</p>
      </div>
      <div class="workbench-actions">
        <RouterLink class="workbench-profile" to="/person">
          <el-icon><User /></el-icon> 个人信息
        </RouterLink>
        <el-tooltip content="偏好设置" placement="bottom">
          <el-button :icon="Setting" circle aria-label="工作台偏好设置" @click="app.prefDialogVisible = true" />
        </el-tooltip>
      </div>
    </header>
    <div class="workbench-toolbar">
      <h2>应用导航</h2>
      <el-input v-model="query" :prefix-icon="Search" clearable placeholder="搜索页面或分组" aria-label="搜索工作台页面" class="workbench-search" />
    </div>
    <div v-if="groups.length" class="workbench-groups">
      <NavigationSection v-for="group in groups" :key="group.title" :title="group.title" :pages="group.pages" />
    </div>
    <el-empty v-else :description="query.trim() ? '没有匹配的页面' : '暂无已授权的页面'">
      <el-button v-if="query.trim()" @click="query = ''">清空搜索</el-button>
    </el-empty>
  </section>
</template>

<style scoped>
.workbench { width: 100%; max-width: 1200px; margin-inline: auto; padding: 12px 8px 32px; }
.workbench-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; padding-block: 8px 28px; }
.workbench h1 { font-size: 1.714286rem; font-weight: 650; margin: 0 0 8px; }
.workbench p { color: var(--text-secondary); overflow-wrap: anywhere; }
.workbench-separator { margin-inline: 12px; color: var(--text-placeholder); }
.workbench-actions { display: flex; align-items: center; gap: 18px; }
.workbench-profile { display: inline-flex; min-height: 38px; gap: 8px; align-items: center; color: var(--brand-text-accent); }
.workbench-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; padding-block: 12px 24px; }
.workbench-toolbar h2 { font-size: 1rem; font-weight: 600; }
.workbench-search { width: min(320px, 100%); }
.workbench-groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(270px, 100%), 1fr)); gap: 28px; align-items: start; }
@media (max-width: 600px) {
  .workbench { padding: 4px 0 20px; }
  .workbench-toolbar { align-items: stretch; flex-direction: column; }
  .workbench-search { width: 100%; }
}
</style>
