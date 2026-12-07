<script setup lang="ts">
import type { ApiSyncState } from '@/api/management/api'
defineProps<{ states: ApiSyncState[] }>()
</script>

<template>
  <el-collapse class="api-sync-status">
    <el-collapse-item title="服务同步状态" name="services">
      <el-table :data="states" size="small" empty-text="暂无同步记录">
        <el-table-column prop="serviceName" label="服务" min-width="100" />
        <el-table-column prop="apiVersion" label="运行版本" min-width="100" />
        <el-table-column label="最近尝试" min-width="100">
          <template #default="{ row }"><el-tag :type="row.status === 'SYNCED' ? 'success' : 'danger'" size="small">{{ row.status === 'SYNCED' ? '已同步' : '同步失败' }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="releaseId" label="已接受发布" min-width="140" show-overflow-tooltip />
        <el-table-column label="部署批次" min-width="100"><template #default="{ row }">{{ row.generation || '开发模式' }}</template></el-table-column>
        <el-table-column prop="apiCount" label="接口数" width="80" />
        <el-table-column prop="syncTime" label="最近成功" min-width="180" />
        <el-table-column prop="lastAttemptTime" label="最近尝试时间" min-width="180" />
        <el-table-column prop="lastAttemptReleaseId" label="尝试发布" min-width="140" show-overflow-tooltip />
        <el-table-column prop="lastError" label="失败原因" min-width="250" show-overflow-tooltip />
      </el-table>
    </el-collapse-item>
  </el-collapse>
</template>

<style scoped>
.api-sync-status { margin-bottom: 16px; }
</style>
