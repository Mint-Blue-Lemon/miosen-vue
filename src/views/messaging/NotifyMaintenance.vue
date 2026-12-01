<script setup lang="ts">
import { shallowRef } from 'vue'
import NotifyConfigPanel from './components/NotifyConfigPanel.vue'
import ChannelAccountPanel from './components/ChannelAccountPanel.vue'
import DeliveryLogPanel from './components/DeliveryLogPanel.vue'

const activeTab = shallowRef('config')
</script>

<template>
  <div class="page-container notify-maintenance">
    <header class="page-header">
      <div>
        <h2>消息维护</h2>
        <p>平台通知模板、发送渠道与投递结果</p>
      </div>
    </header>
    <el-card shadow="never">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="通知配置" name="config"><NotifyConfigPanel v-if="activeTab === 'config'" /></el-tab-pane>
        <el-tab-pane label="渠道账户" name="account"><ChannelAccountPanel v-if="activeTab === 'account'" /></el-tab-pane>
        <el-tab-pane label="投递日志" name="delivery"><DeliveryLogPanel v-if="activeTab === 'delivery'" /></el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
</template>

<style scoped>
.notify-maintenance { padding: 20px; }
.page-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.page-header h2 { margin: 0; font-size: 22px; font-weight: 600; letter-spacing: 0; }
.page-header p { margin: 6px 0 0; color: var(--el-text-color-secondary); }
@media (max-width: 760px) { .notify-maintenance { padding: 12px; } }
</style>
