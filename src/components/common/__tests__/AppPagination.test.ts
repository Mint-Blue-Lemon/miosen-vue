import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ElPagination } from 'element-plus'
import AppPagination from '../AppPagination.vue'

afterEach(() => vi.unstubAllGlobals())

function mediaQuery(matches = false) {
  let listener: () => void = () => undefined
  const media = { matches, addEventListener: vi.fn((_: string, callback: () => void) => { listener = callback }), removeEventListener: vi.fn() }
  vi.stubGlobal('matchMedia', () => media)
  return { media, change: (value: boolean) => { media.matches = value; listener() } }
}

describe('responsive pagination', () => {
  it('keeps the parent page binding and only issues one page-change action', async () => {
    mediaQuery()
    const change = vi.fn()
    const update = vi.fn()
    const wrapper = mount(AppPagination, { attrs: { total: 100, currentPage: 1, pageSize: 10, 'onUpdate:pageSize': vi.fn(), 'onUpdate:currentPage': update, onCurrentChange: change } })
    await wrapper.get('.btn-next').trigger('click')
    expect(update).toHaveBeenCalledWith(2)
    expect(change).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('keeps page-size selection on mobile and restores the full layout on desktop', async () => {
    const { media, change } = mediaQuery(true)
    const wrapper = mount(AppPagination, { attrs: { total: 100 } })
    await nextTick()
    expect(wrapper.getComponent(ElPagination).props('pagerCount')).toBe(5)
    expect(wrapper.getComponent(ElPagination).props('layout')).toContain('sizes')
    expect(wrapper.getComponent(ElPagination).props('layout')).not.toContain('jumper')
    change(false)
    await nextTick()
    expect(wrapper.getComponent(ElPagination).props('layout')).toContain('jumper')
    wrapper.unmount()
    expect(media.removeEventListener).toHaveBeenCalled()
  })
})
