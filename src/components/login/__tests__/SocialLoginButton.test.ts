import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SocialLoginButton from '../SocialLoginButton.vue'

const provider = {
  providerType: 'WECHAT_OPEN',
  providerName: '\u5fae\u4fe1',
  icon: 'wechat-open',
  authorizeMode: 'REDIRECT',
}

describe('SocialLoginButton', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('expands only after the configured hover delay and collapses on leave', async () => {
    vi.useFakeTimers()
    const wrapper = mount(SocialLoginButton, { props: { provider } })
    const button = wrapper.get('button')

    await button.trigger('mouseenter')
    vi.advanceTimersByTime(2999)
    await wrapper.vm.$nextTick()
    expect(button.classes()).not.toContain('is-expanded')

    vi.advanceTimersByTime(1)
    await wrapper.vm.$nextTick()
    expect(button.classes()).toContain('is-expanded')

    await button.trigger('mouseleave')
    expect(button.classes()).not.toContain('is-expanded')
  })

  it('emits the provider type when clicked', async () => {
    const wrapper = mount(SocialLoginButton, { props: { provider } })

    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('select')).toEqual([['WECHAT_OPEN']])
  })
})
