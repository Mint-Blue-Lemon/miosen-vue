import { createRouter, createWebHistory } from 'vue-router'
import { staticRoutes } from './staticRoutes'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    ...staticRoutes,
    {
      path: '/',
      name: 'Layout',
      component: () => import('@/layout/index.vue'),
      children: [
        {
          path: 'home',
          name: 'Home',
          component: () => import('@/views/home/index.vue'),
          meta: { title: '首页', icon: 'HomeFilled', affix: true }
        },
        {
          path: 'person',
          name: '个人信息',
          component: () => import('@/views/profile/index.vue'),
          meta: { hidden: true, title: '个人信息' }
        },
        {
          path: 'password',
          name: '修改密码',
          component: () => import('@/views/profile/password.vue'),
          meta: { hidden: true, title: '修改密码' }
        },
        {
          path: 'redirect/:path(.*)',
          name: 'Redirect',
          component: () => import('@/views/redirect/index.vue'),
          meta: { hidden: true }
        },
      ]
    },
  ]
})

export default router
