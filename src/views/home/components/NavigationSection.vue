<script setup lang="ts">
import { ArrowRight, Document } from '@element-plus/icons-vue'
import type { NavigationCommand } from '@/router/navigationCommands'

defineProps<{ title: string; pages: NavigationCommand[] }>()
</script>

<template>
  <section class="navigation-section" :aria-label="title">
    <header class="navigation-section__heading">
      <h2>{{ title }}</h2>
      <span>{{ pages.length }}</span>
    </header>
    <ul class="navigation-section__list">
      <li v-for="page in pages" :key="page.path">
        <RouterLink :to="page.path" class="page-link">
          <el-icon class="page-link__icon" aria-hidden="true"><Document /></el-icon>
          <span class="page-link__name">{{ page.label }}</span>
          <el-icon class="page-link__arrow" aria-hidden="true"><ArrowRight /></el-icon>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.navigation-section { min-width: 0; }
.navigation-section__heading { display: flex; align-items: center; gap: 10px; padding-block: 18px 12px; border-top: 1px solid var(--border-color); }
.navigation-section__heading h2 { font-size: 1rem; font-weight: 600; }
.navigation-section__heading > span { color: var(--text-secondary); font-size: var(--font-xs); font-variant-numeric: tabular-nums; }
.navigation-section__list { display: grid; gap: 4px; list-style: none; }
.page-link { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 10px 12px; border: 1px solid transparent; border-radius: var(--radius-sm); color: var(--text-regular); transition: background-color var(--motion-fast), border-color var(--motion-fast); }
.page-link:hover { background: var(--card-bg); border-color: var(--border-color); color: var(--brand-text-accent); }
.page-link__icon { color: var(--text-secondary); font-size: 18px; }
.page-link__name { min-width: 0; flex: 1; overflow-wrap: anywhere; }
.page-link__arrow { color: var(--text-secondary); font-size: 14px; }
.page-link:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
html[data-density='compact'] .page-link { min-height: 40px; padding-block: 6px; }
</style>
