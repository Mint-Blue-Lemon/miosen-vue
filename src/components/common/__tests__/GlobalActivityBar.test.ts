import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import GlobalActivityBar from '../GlobalActivityBar.vue'

describe('GlobalActivityBar', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not flash for short requests', async () => {
    vi.useFakeTimers()
    const wrapper = mount(GlobalActivityBar, { props: { active: true, delay: 180 } })

    await vi.advanceTimersByTimeAsync(120)
    await wrapper.setProps({ active: false })

    expect(wrapper.find('[role="progressbar"]').exists()).toBe(false)
  })

  it('announces longer requests without blocking the page', async () => {
    vi.useFakeTimers()
    const wrapper = mount(GlobalActivityBar, { props: { active: true, delay: 100 } })

    await vi.advanceTimersByTimeAsync(100)

    const progress = wrapper.get('[role="progressbar"]')
    expect(progress.attributes('aria-label')).toBe('页面正在更新')
    expect(progress.classes()).toContain('global-activity')
  })
})
