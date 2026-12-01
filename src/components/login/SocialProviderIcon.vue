<script setup lang="ts">
import { Connection } from '@element-plus/icons-vue'
import { ElIcon } from 'element-plus'
</script>

<template>
  <ElIcon class="social-provider-icon" :size="22" aria-hidden="true">
    <Connection />
  </ElIcon>
</template>

<style scoped>
.social-provider-icon {
  width: 22px;
  height: 22px;
  flex: 0 0 22px;
  color: var(--el-text-color-regular);
}
</style>
