import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMobileSidebar } from '../useMobileSidebar'

function createMediaQuery(initialMatches: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>()
  const mediaQuery = {
    matches: initialMatches,
    media: '(max-width: 768px)',
    onchange: null,
    addEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.add(listener)
    }),
    removeEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener)
    }),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList

  function setMatches(matches: boolean) {
    Object.defineProperty(mediaQuery, 'matches', { configurable: true, value: matches })
    listeners.forEach(listener => listener({ matches } as MediaQueryListEvent))
  }

  return { mediaQuery, setMatches }
}

const TestHost = defineComponent({
  setup() {
    return useMobileSidebar()
  },
  template: `
    <div>
      <output data-testid="state">
        {{ isMobile ? 'mobile' : 'desktop' }}-{{ mobileSidebarOpen ? 'open' : 'closed' }}
      </output>
      <button type="button" @click="toggleMobileSidebar">切换导航</button>
    </div>
  `,
})

describe('useMobileSidebar', () => {
  let media: ReturnType<typeof createMediaQuery>

  beforeEach(() => {
    media = createMediaQuery(false)
    vi.stubGlobal('matchMedia', vi.fn(() => media.mediaQuery))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens only on demand and closes when leaving the mobile breakpoint', async () => {
    const wrapper = mount(TestHost)
    expect(wrapper.get('[data-testid="state"]').text()).toContain('desktop-closed')

    media.setMatches(true)
    await nextTick()
    expect(wrapper.get('[data-testid="state"]').text()).toContain('mobile-closed')

    await wrapper.get('button').trigger('click')
    expect(wrapper.get('[data-testid="state"]').text()).toContain('mobile-open')

    media.setMatches(false)
    await nextTick()
    expect(wrapper.get('[data-testid="state"]').text()).toContain('desktop-closed')

    wrapper.unmount()
    expect(media.mediaQuery.removeEventListener).toHaveBeenCalledOnce()
  })
})
