import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TagsView from '../TagsView.vue'

vi.mock('@/stores/modules/viewCache', () => ({ useViewCacheStore: () => ({ addExcludeView: vi.fn(), removeExcludeView: vi.fn(), renderRouteView: true }) }))
const wrappers: ReturnType<typeof mount>[] = []
afterEach(() => { wrappers.forEach(wrapper => wrapper.unmount()); wrappers.length = 0; document.body.innerHTML = '' })

async function workspace(paths: string[]) {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/', name: 'Home', component: { template: '<div />' }, meta: { title: '首页', affix: true } },
    { path: '/project', name: 'Project', component: { template: '<div />' }, meta: { title: '项目' } },
    { path: '/project/task', name: 'Task', component: { template: '<div />' }, meta: { title: '项目任务', parentPath: '/project' } },
    { path: '/project/task/detail', name: 'TaskDetail', component: { template: '<div />' }, meta: { title: '任务详情', parentPath: '/project/task' } },
    { path: '/settings', name: 'Settings', component: { template: '<div />' }, meta: { title: '设置' } },
  ] })
  await router.push('/')
  await router.isReady()
  const wrapper = mount(TagsView, { attachTo: document.body, global: { plugins: [router, ElementPlus] } })
  wrappers.push(wrapper)
  for (const path of paths) { await router.push(path); await flushPromises() }
  return { wrapper, router }
}

describe('workspace tabs', () => {
  it('renders deep child pages once and closes the entire descendant group', async () => {
    const { wrapper, router } = await workspace(['/project', '/project/task', '/project/task/detail'])
    expect(wrapper.findAll('[data-path="/project/task"]')).toHaveLength(1)
    expect(wrapper.findAll('[data-path="/project/task/detail"]')).toHaveLength(1)
    await wrapper.get('[aria-label="关闭 项目"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
    expect(wrapper.find('[data-path="/project/task/detail"]').exists()).toBe(false)
  })

  it('closes an active child together with its parent and retains the home tab', async () => {
    const { wrapper, router } = await workspace(['/project', '/project/task'])
    await wrapper.get('[aria-label="关闭 项目"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
    expect(wrapper.find('[data-path="/project"]').exists()).toBe(false)
    expect(wrapper.find('[data-path="/project/task"]').exists()).toBe(false)
    expect(wrapper.find('[data-path="/"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="关闭 首页"]').exists()).toBe(false)
  })

  it('does not splice the wrong tab when a child was opened before its parent', async () => {
    const { wrapper } = await workspace(['/project/task', '/project', '/settings'])
    await wrapper.get('[aria-label="关闭 项目"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-path="/project"]').exists()).toBe(false)
    expect(wrapper.find('[data-path="/project/task"]').exists()).toBe(false)
    expect(wrapper.find('[data-path="/settings"]').exists()).toBe(true)
  })

  it('applies close-other to the selected context tab and keeps its parent', async () => {
    const { wrapper, router } = await workspace(['/project', '/project/task', '/settings'])
    await wrapper.get('[data-path="/project/task"]').trigger('contextmenu', { clientX: 30, clientY: 30 })
    const closeOthers = wrapper.findAll('[role="menuitem"]').find(button => button.text() === '关闭其他')!
    await closeOthers.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/project/task')
    expect(wrapper.find('[data-path="/settings"]').exists()).toBe(false)
    expect(wrapper.find('[data-path="/project"]').exists()).toBe(true)
  })

  it('keeps the open tab if navigation is cancelled by an unsaved-change guard', async () => {
    const { wrapper } = await workspace(['/project'])
    const router = wrapper.vm.$router
    router.beforeEach(to => to.path === '/' ? false : undefined)
    await wrapper.get('[aria-label="关闭 项目"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-path="/project"]').exists()).toBe(true)
    expect(router.currentRoute.value.path).toBe('/project')
  })

  it('supports keyboard context menus and returns focus after Escape', async () => {
    const { wrapper } = await workspace(['/project?tab=code#recent'])
    const link = wrapper.get('[data-path="/project"] a')
    expect(link.attributes('href')).toBe('/project?tab=code#recent')
    ;(link.element as HTMLElement).focus()
    await link.trigger('keydown', { key: 'F10', shiftKey: true })
    const menu = wrapper.get('[role="menu"]')
    expect(document.activeElement?.textContent).toBe('刷新')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement?.textContent).toBe('关闭')
    await menu.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(link.element)
  })
})
