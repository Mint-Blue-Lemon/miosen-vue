import { fileURLToPath, URL } from 'node:url'
import http from 'node:http'
import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiProxyTarget = env.VITE_API_PROXY_URL || 'http://127.0.0.1:18091'
  // 开发代理复用长连接，避免页面并发请求时大量短连接触发本地 TCP 连接超时。
  const proxyAgent = new http.Agent({ keepAlive: true, maxSockets: 512, maxTotalSockets: 512, maxFreeSockets: 128, timeout: 60000 })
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
          if (id.includes('node_modules')) {
            if (id.includes('element-plus')) return 'vendor-element-plus'
            if (id.includes('vue') || id.includes('pinia') || id.includes('vue-router')) return 'vendor-vue'
          }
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
    proxy: env.VITE_DISABLE_API_PROXY === 'true' ? undefined : {
      '/management': proxy(),
      '/common': proxy(),
      '/messaging': proxy(),
    },
  },
  }
})
