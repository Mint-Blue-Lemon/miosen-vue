<template>
  <main class="error-page" role="main">
    <div class="error-code">503</div>
    <h1>服务暂时不可用</h1>
    <p>配置中心或后端服务暂时没有响应，请稍后重试。</p>
    <div class="error-actions">
      <el-button type="primary" :loading="reloading" @click="reloadPage">重新连接</el-button>
      <el-button @click="router.push('/login')">返回登录</el-button>
    </div>
  </main>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const reloading = ref(false)

function reloadPage() {
  reloading.value = true
  window.location.reload()
}
</script>

<style scoped>
.error-page {
  box-sizing: border-box;
  display: flex;
  min-height: 100vh;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px 20px;
  color: var(--el-text-color-primary);
  text-align: center;
}

.error-code {
  color: var(--el-color-danger);
  font-size: 88px;
  font-weight: 700;
  line-height: 1;
}

.error-page h1 {
  margin: 20px 0 8px;
  font-size: 22px;
}

.error-page p {
  max-width: 480px;
  margin: 0;
  color: var(--el-text-color-secondary);
  line-height: 1.7;
}

.error-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
  margin-top: 24px;
}
</style>
