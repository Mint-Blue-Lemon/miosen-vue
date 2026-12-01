<template>
  <main class="error-page" role="main">
    <div class="error-code">403</div>
    <h1>暂无访问权限</h1>
    <p>当前账号没有可访问的页面，请联系管理员分配菜单权限。</p>
    <div class="error-actions">
      <el-button type="primary" @click="goToLogin">切换账号</el-button>
      <el-button @click="router.go(-1)">返回上一页</el-button>
    </div>
  </main>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores'

const router = useRouter()

function goToLogin() {
  useUserStore().clearSessionState()
  router.replace('/login')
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
  color: var(--el-color-warning);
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
