<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, User } from '@element-plus/icons-vue'
import { buildNavigationCommands } from '@/router/navigationCommands'
import { useUserStore } from '@/stores'

const user = useUserStore()
const pages = computed(() => buildNavigationCommands(user.menus).filter(page => page.path !== '/home'))
const displayName = computed(() => user.userInfo.nickname || user.userInfo.username || '用户')
</script>

<template>
  <section class="workbench" aria-labelledby="workbench-heading">
    <header class="workbench-heading">
      <div>
        <h1 id="workbench-heading">管理工作台</h1>
        <p>{{ displayName }}</p>
      </div>
      <RouterLink class="workbench-profile" to="/person">
        <el-icon><User /></el-icon> 个人信息
      </RouterLink>
    </header>
    <h2>可用页面</h2>
    <ul v-if="pages.length" class="workbench-pages">
      <li v-for="page in pages" :key="page.path">
        <RouterLink :to="page.path" class="workbench-link">
          <span>{{ page.label }}</span><el-icon aria-hidden="true"><ArrowRight /></el-icon>
        </RouterLink>
      </li>
    </ul>
    <el-empty v-else description="暂无已授权的页面" />
  </section>
</template>

<style scoped>
.workbench { max-width: 1040px; margin-inline: auto; padding: 24px; }
.workbench-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; padding-block: 8px 24px; border-bottom: 1px solid var(--el-border-color); }
.workbench h1 { font-size: 24px; margin: 0 0 6px; }
.workbench h2 { font-size: 16px; margin-block: 22px 8px; }
.workbench p { margin: 0; color: var(--el-text-color-secondary); overflow-wrap: anywhere; }
.workbench-profile { display: inline-flex; gap: 6px; align-items: center; color: var(--el-color-primary); }
.workbench-pages { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 0 24px; padding: 0; margin: 0; list-style: none; }
.workbench-link { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 46px; padding: 6px 0; border-bottom: 1px solid var(--el-border-color-lighter); color: var(--el-text-color-primary); text-decoration: none; overflow-wrap: anywhere; }
.workbench-link:hover { color: var(--el-color-primary); }
.workbench-link:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 3px; }
@media (max-width: 600px) { .workbench { padding: 16px; } }
</style>
