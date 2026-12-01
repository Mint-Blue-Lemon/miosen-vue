import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
// Element Plus 官方深色变量：缺少它时 `--el-fill-color-lighter` 等变量仍是浅色，深色主题会出现白底浅字
import 'element-plus/theme-chalk/dark/css-vars.css'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'

import App from './App.vue'
import AppPagination from './components/common/AppPagination.vue'
import router from './router'
import { setupPermissionDirectives } from './directive/permission'
import './assets/main.css'

// 导入路由守卫（通过副作用注册 beforeEach）
import './router/guard'

const app = createApp(App)

// 注册所有 Element Plus 图标
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}

app.use(createPinia())
app.use(router)
app.use(ElementPlus, { locale: zhCn, size: 'default' })
app.component('AppPagination', AppPagination)

// 注册权限指令
setupPermissionDirectives(app)

app.mount('#app')
