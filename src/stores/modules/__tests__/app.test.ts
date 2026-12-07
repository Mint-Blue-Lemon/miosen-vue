import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, disposePinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useAppStore } from '../app'

describe('appearance preferences', () => {
  let pinia: ReturnType<typeof createPinia>
  const media = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('class')
    document.documentElement.removeAttribute('style')
    delete document.documentElement.dataset.density
    delete document.documentElement.dataset.motion
    media.matches = false
    media.addEventListener.mockClear()
    media.removeEventListener.mockClear()
    vi.stubGlobal('matchMedia', vi.fn(() => media))
    pinia = createPinia()
    setActivePinia(pinia)
  })

  afterEach(() => {
    disposePinia(pinia)
    vi.unstubAllGlobals()
  })

  it('applies preset, custom colors and mode-specific settings immediately', async () => {
    const store = useAppStore()
    store.setTheme('light')
    store.setPalette('forest')
    expect(document.documentElement.style.getPropertyValue('--admin-action-bg')).toBe('#247758')

    store.setPalette('custom')
    store.setCustomColor('light', 'action', '#ff00ff')
    store.setCustomColor('light', 'tint', '#ff0000')
    store.setCustomColor('dark', 'action', '#000000')
    expect(store.paletteId).toBe('custom')
    expect(store.customPalette?.light.action).toBe('#ff00ff')
    expect(document.documentElement.style.getPropertyValue('--brand-text-accent')).not.toBe('#247758')

    store.setTheme('dark')
    expect(document.documentElement.style.getPropertyValue('--admin-action-bg')).not.toBe('#000000')
    await nextTick()
    const saved = JSON.parse(localStorage.getItem('preferences') || '{}')
    expect(saved.paletteId).toBe('custom')
    expect(saved.customPalette.dark.action).toBe('#000000')
  })

  it('restores system theme, palette, type size, density and radius after reset', async () => {
    const store = useAppStore()
    store.setTheme('light')
    store.setPalette('ocean')
    store.fontSize = 'large'
    store.borderRadius = 0
    store.density = 'compact'
    store.enableAnimation = false
    await nextTick()

    store.resetPreferences()
    await nextTick()

    expect(store.theme).toBe('auto')
    expect(store.isDark).toBe(false)
    expect(store.paletteId).toBe('graphite')
    expect(store.customPalette).toBeNull()
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--admin-action-bg')).toBe('#3564d4')
    expect(document.documentElement.dataset.density).toBe('comfortable')
    expect(document.documentElement.dataset.motion).toBe('full')
    expect(document.documentElement.style.fontSize).toBe('14px')
    expect(document.documentElement.style.getPropertyValue('--radius-md')).toBe('8px')
  })

  it('follows system changes only in auto mode and removes its listener on disposal', () => {
    const store = useAppStore()
    const listener = media.addEventListener.mock.calls[0]![1] as () => void
    media.matches = true
    listener()
    expect(store.isDark).toBe(true)
    store.setTheme('light')
    listener()
    expect(store.isDark).toBe(false)
    disposePinia(pinia)
    expect(media.removeEventListener).toHaveBeenCalledWith('change', listener)
  })

  it('retains saved appearance and persists density and motion preferences', async () => {
    localStorage.setItem('preferences', JSON.stringify({ theme: 'dark', paletteId: 'ocean', density: 'compact', fontSize: 'large' }))
    const store = useAppStore()
    expect(store.theme).toBe('dark')
    expect(store.paletteId).toBe('ocean')
    expect(document.documentElement.dataset.density).toBe('compact')
    expect(document.documentElement.style.fontSize).toBe('15px')
    store.density = 'comfortable'
    store.enableAnimation = false
    await nextTick()
    expect(document.documentElement.dataset.motion).toBe('reduced')
    expect(JSON.parse(localStorage.getItem('preferences')!)).toMatchObject({ theme: 'dark', paletteId: 'ocean', density: 'comfortable', enableAnimation: false })
  })

  it('migrates a non-default legacy accent without losing the saved theme', () => {
    localStorage.setItem('preferences', JSON.stringify({ theme: 'light', primaryColor: '#728a75' }))
    const store = useAppStore()

    expect(store.theme).toBe('light')
    expect(store.paletteId).toBe('custom')
    expect(store.customPalette?.light.accent).toBe('#728a75')
  })
})
