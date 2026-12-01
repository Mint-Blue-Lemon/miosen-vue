import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useAppStore } from '../app'

describe('appearance preferences', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('class')
    document.documentElement.removeAttribute('style')
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
    })))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('applies preset, custom colors and mode-specific settings immediately', async () => {
    const store = useAppStore()
    store.setTheme('light')
    store.setPalette('forest')
    expect(document.documentElement.style.getPropertyValue('--admin-action-bg')).toBe('#2f654f')

    store.setPalette('custom')
    store.setCustomColor('light', 'action', '#ff00ff')
    store.setCustomColor('light', 'tint', '#ff0000')
    store.setCustomColor('dark', 'action', '#000000')
    expect(store.paletteId).toBe('custom')
    expect(store.customPalette?.light.action).toBe('#ff00ff')
    expect(document.documentElement.style.getPropertyValue('--brand-text-accent')).not.toBe('#2f654f')

    store.setTheme('dark')
    expect(document.documentElement.style.getPropertyValue('--admin-action-bg')).not.toBe('#000000')
    await nextTick()
    const saved = JSON.parse(localStorage.getItem('preferences') || '{}')
    expect(saved.paletteId).toBe('custom')
    expect(saved.customPalette.dark.action).toBe('#000000')
  })

  it('applies default theme, palette, type size and radius immediately after reset', () => {
    const store = useAppStore()
    store.setTheme('light')
    store.setPalette('ocean')
    store.fontSize = 'large'
    store.borderRadius = 0

    store.resetPreferences()

    expect(store.theme).toBe('dark')
    expect(store.isDark).toBe(true)
    expect(store.paletteId).toBe('graphite')
    expect(store.customPalette).toBeNull()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.getPropertyValue('--brand-accent')).toBe('#d5a082')
    expect(document.documentElement.style.fontSize).toBe('14px')
    expect(document.documentElement.style.getPropertyValue('--radius-md')).toBe('8px')
  })

  it('migrates a non-default legacy accent without losing the saved theme', () => {
    localStorage.setItem('preferences', JSON.stringify({ theme: 'light', primaryColor: '#728a75' }))
    const store = useAppStore()

    expect(store.theme).toBe('light')
    expect(store.paletteId).toBe('custom')
    expect(store.customPalette?.light.accent).toBe('#728a75')
  })
})
