import { defineComponent, nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDictDataByType } from '@/api/management/dict'
import { invalidateDictCache } from '@/hooks/useDict'
import DictSelect from '../DictSelect.vue'

vi.mock('@/api/management/dict', () => ({
  getDictDataByType: vi.fn(),
}))

const ElSelectStub = defineComponent({
  props: {
    modelValue: [String, Number],
    loading: Boolean,
    filterable: Boolean,
    allowCreate: Boolean,
  },
  emits: ['update:modelValue'],
  template: `
    <button
      data-test="select"
      :data-loading="String(loading)"
      :data-filterable="String(filterable)"
      :data-allow-create="String(allowCreate)"
      @click="$emit('update:modelValue', '2')"
    ><slot /><slot name="empty" /></button>
  `,
})

const ElOptionStub = defineComponent({
  props: ['label', 'value'],
  template: '<span class="option" :data-value="value">{{ label }}</span>',
})

function mountSelect(props: Record<string, unknown>) {
  const wrapper = mount(DictSelect, {
    props,
    global: {
      stubs: {
        'el-select': ElSelectStub,
        'el-option': ElOptionStub,
        'el-button': { template: '<button type="button"><slot /></button>' },
      },
    },
  })
  mountedWrappers.push(wrapper)
  return wrapper
}

const mountedWrappers: Array<ReturnType<typeof mount>> = []

afterEach(() => {
  mountedWrappers.splice(0).forEach(wrapper => wrapper.unmount())
})

describe('DictSelect', () => {
  beforeEach(() => {
    invalidateDictCache()
    vi.mocked(getDictDataByType).mockReset()
  })

  it('reloads options when the reactive dictionary type changes', async () => {
    vi.mocked(getDictDataByType)
      .mockResolvedValueOnce({ data: [{ label: '开发', value: 'DEV' }] } as never)
      .mockResolvedValueOnce({ data: [{ label: '生产', value: 'PROD' }] } as never)

    const wrapper = mountSelect({ type: 'environment_a' })
    await flushPromises()
    expect(wrapper.text()).toContain('开发')

    await wrapper.setProps({ type: 'environment_b' })
    await flushPromises()

    expect(getDictDataByType).toHaveBeenNthCalledWith(1, 'environment_a')
    expect(getDictDataByType).toHaveBeenNthCalledWith(2, 'environment_b')
    expect(wrapper.text()).toContain('生产')
  })

  it('keeps numeric business fields numeric', async () => {
    vi.mocked(getDictDataByType).mockResolvedValue({ data: [] } as never)
    const wrapper = mountSelect({ type: 'sys_data_scope', modelValue: 5, valueType: 'number' })
    await flushPromises()

    await wrapper.get('[data-test="select"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([2])
  })

  it('enables filtering automatically when custom values are allowed', async () => {
    vi.mocked(getDictDataByType).mockResolvedValue({ data: [] } as never)
    const wrapper = mountSelect({ type: 'ai_framework', allowCreate: true })
    await nextTick()

    const select = wrapper.get('[data-test="select"]')
    expect(select.attributes('data-filterable')).toBe('true')
    expect(select.attributes('data-allow-create')).toBe('true')
  })

  it('reloads cached options after dictionary maintenance invalidates the type', async () => {
    vi.mocked(getDictDataByType)
      .mockResolvedValueOnce({ data: [{ label: '旧状态', value: 'OLD' }] } as never)
      .mockResolvedValueOnce({ data: [{ label: '新状态', value: 'NEW' }] } as never)

    const wrapper = mountSelect({ type: 'maintenance_status' })
    await flushPromises()
    expect(wrapper.text()).toContain('旧状态')

    invalidateDictCache('maintenance_status')
    await flushPromises()
    await nextTick()

    expect(getDictDataByType).toHaveBeenCalledWith('maintenance_status')
    expect(wrapper.text()).toContain('新状态')
    expect(wrapper.text()).not.toContain('旧状态')
  })

  it('keeps the selected value when loading fails and offers a working retry', async () => {
    vi.mocked(getDictDataByType)
      .mockRejectedValueOnce(new Error('暂时无法读取字典'))
      .mockResolvedValueOnce({ data: [{ label: '正常', value: '0' }] } as never)
    const wrapper = mountSelect({ type: 'retry_status', modelValue: 0, valueType: 'number' })
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('暂时无法读取字典')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('正常')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('does not show options from the previous type while the new type is loading', async () => {
    let finish!: (value: never) => void
    vi.mocked(getDictDataByType)
      .mockResolvedValueOnce({ data: [{ label: '旧类型', value: 'OLD' }] } as never)
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    const wrapper = mountSelect({ type: 'old_type' })
    await flushPromises()
    await wrapper.setProps({ type: 'next_type' })

    expect(wrapper.text()).not.toContain('旧类型')
    finish({ data: [{ label: '新类型', value: 'NEW' }] } as never)
    await flushPromises()
    expect(wrapper.text()).toContain('新类型')
  })
})
