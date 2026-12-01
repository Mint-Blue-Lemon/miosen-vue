<script setup lang="ts">
import { shallowRef } from 'vue'
import NacosClusterPanel from '@/components/monitor/nacos/NacosClusterPanel.vue'
import NacosConfigPanel from '@/components/monitor/nacos/NacosConfigPanel.vue'
import NacosServicePanel from '@/components/monitor/nacos/NacosServicePanel.vue'

const activeTab = shallowRef('services')
</script>

<template>
  <div class="monitor-page">
    <el-tabs v-model="activeTab">
      <el-tab-pane label="服务列表" name="services" lazy>
        <NacosServicePanel />
      </el-tab-pane>
      <el-tab-pane label="配置列表" name="configs" lazy>
        <NacosConfigPanel />
      </el-tab-pane>
      <el-tab-pane label="集群状态" name="cluster" lazy>
        <NacosClusterPanel />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<style scoped>
.monitor-page {
  min-width: 0;
}
</style>
