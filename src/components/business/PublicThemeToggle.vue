<script setup lang="ts">
import { computed } from 'vue'
import { Moon, Sunny } from '@element-plus/icons-vue'
import { useAppStore } from '@/stores/modules/app'

const app = useAppStore()
const label = computed(() => app.isDark ? '切换到浅色模式' : '切换到深色模式')
</script>

<template>
  <el-tooltip :content="label" placement="bottom" :show-after="300">
    <button type="button" class="public-theme-toggle" :aria-label="label" @click="app.toggleTheme()">
      <el-icon :size="19" aria-hidden="true"><Sunny v-if="app.isDark" /><Moon v-else /></el-icon>
    </button>
  </el-tooltip>
</template>

<style scoped>
.public-theme-toggle { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 40px; width: 40px; height: 40px; padding: 0; border: 1px solid var(--portal-border); border-radius: 6px; background: var(--portal-surface); color: var(--portal-ink); cursor: pointer; }
.public-theme-toggle:hover { background: var(--portal-surface-muted); }
.public-theme-toggle:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 3px; }
</style>
