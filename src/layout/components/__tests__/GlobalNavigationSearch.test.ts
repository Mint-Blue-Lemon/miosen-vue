import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import GlobalNavigationSearch from '../GlobalNavigationSearch.vue'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  menus: [{
    id: 1,
    name: '项目管理',
    menuType: 'M',
    children: [{ id: 2, name: '项目中心', menuType: 'C', path: 'project/center' }],
  }],
}))

vi.mock('@/stores', () => ({
  useUserStore: () => ({ menus: mocks.menus }),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

const TooltipStub = defineComponent({
  template: '<span><slot /></span>',
})

const DialogStub = defineComponent({
  props: { modelValue: Boolean },
  emits: ['update:modelValue'],
  template: '<div v-if="modelValue" role="dialog"><slot /></div>',
})

const EmptyStub = defineComponent({
  props: { description: String },
  template: '<p>{{ description }}</p>',
})

const ButtonStub = defineComponent({
  inheritAttrs: false,
  template: '<button type="button" v-bind="$attrs"><slot /></button>',
})

function mountSearch() {
  return mount(GlobalNavigationSearch, {
    attachTo: document.body,
    global: {
      stubs: {
        'el-tooltip': TooltipStub,
        'el-dialog': DialogStub,
        'el-empty': EmptyStub,
        'el-button': ButtonStub,
        'el-icon': true,
        Search: true,
        Close: true,
      },
    },
  })
}

describe('GlobalNavigationSearch', () => {
  beforeEach(() => mocks.push.mockClear())

  it('filters accessible pages and navigates with arrow keys and Enter', async () => {
    const wrapper = mountSearch()
    await wrapper.get('[aria-label="搜索页面"]').trigger('click')

    const input = wrapper.get('input[aria-label="搜索导航"]')
    await input.setValue('项目')
    expect(wrapper.findAll('[role="option"]')).toHaveLength(1)
    expect(input.attributes('aria-expanded')).toBe('true')

    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'Enter' })

    expect(mocks.push).toHaveBeenCalledWith('/project/center')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('opens with Ctrl+K, closes with Escape, and returns focus to the trigger', async () => {
    const wrapper = mountSearch()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
    await nextTick()

    const input = wrapper.get('input[aria-label="搜索导航"]')
    expect(document.activeElement).toBe(input.element)

    await input.trigger('keydown', { key: 'Escape' })
    await nextTick()

    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('[aria-label="搜索页面"]').element)
    wrapper.unmount()
  })

  it('does not navigate while Enter confirms a Chinese input method selection', async () => {
    const wrapper = mountSearch()
    await wrapper.get('[aria-label="搜索页面"]').trigger('click')

    const input = wrapper.get('input[aria-label="搜索导航"]')
    await input.setValue('项目')
    await input.trigger('keydown', { key: 'Enter', isComposing: true })

    expect(mocks.push).not.toHaveBeenCalled()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
    await input.trigger('keydown', { key: 'Enter' })
    expect(mocks.push).toHaveBeenCalledWith('/project/center')
    wrapper.unmount()
  })

  it('prevents the layout from handling Escape while the search dialog is open', async () => {
    const wrapper = mountSearch()
    await wrapper.get('[aria-label="搜索页面"]').trigger('click')

    const dialog = wrapper.get('[role="dialog"]')
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    dialog.element.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    wrapper.unmount()
  })
})
