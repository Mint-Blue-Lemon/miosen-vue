import { fileURLToPath, URL } from 'node:url'
import http from 'node:http'
import https from 'node:https'
import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiProxyTarget = env.VITE_API_PROXY_URL || 'http://127.0.0.1:18091'
  const { protocol } = new URL(apiProxyTarget)
  if (protocol !== 'http:' && protocol !== 'https:') {
    throw new Error('VITE_API_PROXY_URL must use HTTP or HTTPS')
  }
  const ProxyAgent = protocol === 'https:' ? https.Agent : http.Agent
  // 开发代理复用长连接，避免页面并发请求时大量短连接触发本地 TCP 连接超时。
  const proxyAgent = new ProxyAgent({ keepAlive: true, maxSockets: 512, maxTotalSockets: 512, maxFreeSockets: 128, timeout: 60000 })
  const proxy = () => ({
    target: apiProxyTarget,
    changeOrigin: true,
    agent: proxyAgent,
  })

  return {
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/\/node_modules\/(element-plus|@element-plus\/icons-vue)\//.test(id)) return 'vendor-element-plus'
          if (/\/node_modules\/(vue|pinia|vue-router|@vue\/[^/]+)\//.test(id)) return 'vendor-vue'
          if (id.includes('/src/stores/') || id.includes('/src/router/')) return 'app-core'
        }
      }
    },
    chunkSizeWarningLimit: 800,
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/__tests__/**/*.test.ts'],
    clearMocks: true,
    restoreMocks: true,
  },
  appType: 'spa',
  server: {
    port: 5186,
    strictPort: true,
    proxy: env.VITE_DISABLE_API_PROXY === 'true' ? undefined : {
      '/management': proxy(),
      '/common': proxy(),
      '/messaging': proxy(),
    },
  },
  }
})
