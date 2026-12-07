import { defineStore } from 'pinia'
import { onScopeDispose, shallowRef, watch } from 'vue'
import {
  buildPaletteSurfaceTokens,
  buildPaletteTokens,
  clonePalettePair,
  DEFAULT_PALETTE_ID,
  isPaletteId,
  normalizeHexColor,
  resolvePalettePair,
  sanitizePalettePair,
  type PaletteColorKey,
  type PaletteMode,
  type PalettePair,
} from '@/utils/themePalette'

const STORAGE_KEY = 'preferences'

interface Preferences {
  theme: 'light' | 'dark' | 'auto'
  paletteId: string
  customPalette: PalettePair | null
  fontSize: 'small' | 'medium' | 'large'
  density: 'comfortable' | 'compact'
  borderRadius: number
  sidebarCollapsed: boolean
  showTagsView: boolean
  showBreadcrumb: boolean
  showLogo: boolean
  contentFullWidth: boolean
  enableAnimation: boolean
  animationType: 'fade' | 'slide' | 'zoom'
  showWatermark: boolean
  showFooter: boolean
  enterToConfirm: boolean
}

const defaults: Preferences = {
  theme: 'auto',
  paletteId: DEFAULT_PALETTE_ID,
  customPalette: null,
  fontSize: 'medium',
  density: 'comfortable',
  borderRadius: 8,
  sidebarCollapsed: false,
  showTagsView: true,
  showBreadcrumb: true,
  showLogo: true,
  contentFullWidth: false,
  enableAnimation: true,
  animationType: 'fade',
  showWatermark: false,
  showFooter: false,
  enterToConfirm: false,
}

function loadPreferences(): Partial<Preferences> & { primaryColor?: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function savePreferences(prefs: Partial<Preferences>) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)) } catch { /* 存储不可用时仍允许本次会话调整外观。 */ }
}

export const useAppStore = defineStore('app', () => {
  const saved = loadPreferences()

  const sidebarCollapsed = shallowRef(saved.sidebarCollapsed ?? defaults.sidebarCollapsed)
  const isDark = shallowRef(false)
  const theme = shallowRef<Preferences['theme']>(['light', 'dark', 'auto'].includes(saved.theme ?? '') ? saved.theme! : defaults.theme)
  const legacyAccent = normalizeHexColor(saved.primaryColor)
  const legacyPalette = !saved.paletteId && legacyAccent && !['#d77e50', '#f97316'].includes(legacyAccent)
    ? clonePalettePair(resolvePalettePair(DEFAULT_PALETTE_ID, null))
    : null
  if (legacyPalette && legacyAccent) {
    legacyPalette.light.accent = legacyAccent
    legacyPalette.dark.accent = legacyAccent
  }
  const customPalette = shallowRef<PalettePair | null>(sanitizePalettePair(saved.customPalette) ?? legacyPalette)
  const paletteId = shallowRef(isPaletteId(saved.paletteId)
    ? saved.paletteId
    : legacyPalette ? 'custom' : defaults.paletteId)
  const fontSize = shallowRef<Preferences['fontSize']>(saved.fontSize ?? defaults.fontSize)
  const density = shallowRef<Preferences['density']>(saved.density === 'compact' ? 'compact' : 'comfortable')
  const borderRadius = shallowRef(Math.min(8, Math.max(0, saved.borderRadius ?? defaults.borderRadius)))
  const showTagsView = shallowRef(saved.showTagsView ?? defaults.showTagsView)
  const showBreadcrumb = shallowRef(saved.showBreadcrumb ?? defaults.showBreadcrumb)
  const showLogo = shallowRef(saved.showLogo ?? defaults.showLogo)
  const contentFullWidth = shallowRef(saved.contentFullWidth ?? defaults.contentFullWidth)
  const enableAnimation = shallowRef(saved.enableAnimation ?? defaults.enableAnimation)
  const animationType = shallowRef<Preferences['animationType']>(saved.animationType ?? defaults.animationType)
  const showWatermark = shallowRef(saved.showWatermark ?? defaults.showWatermark)
  const showFooter = shallowRef(saved.showFooter ?? defaults.showFooter)
  const enterToConfirm = shallowRef(saved.enterToConfirm ?? defaults.enterToConfirm)
  const prefDialogVisible = shallowRef(false)

// ========== 主题 ==========
  function resolveDark(): boolean {
    if (theme.value === 'auto') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches
    }
    return theme.value === 'dark'
  }

  function applyTheme() {
    isDark.value = resolveDark()
    document.documentElement.classList.toggle('dark', isDark.value)
    document.documentElement.dataset.theme = isDark.value ? 'dark' : 'light'
    applyPalette()
  }

  function setTheme(val: Preferences['theme']) {
    theme.value = val
    applyTheme()
  }

// 自动模式下监听系统主题变化
  const colorScheme = window.matchMedia('(prefers-color-scheme: dark)')
  function handleSystemTheme() {
    if (theme.value === 'auto') applyTheme()
  }
  colorScheme.addEventListener('change', handleSystemTheme)
  onScopeDispose(() => colorScheme.removeEventListener('change', handleSystemTheme))

// ========== 配色组合 ==========
  function applyPalette() {
    const el = document.documentElement
    const pair = resolvePalettePair(paletteId.value, customPalette.value)
    const mode: PaletteMode = isDark.value ? 'dark' : 'light'
    for (const [name, value] of Object.entries({
      ...buildPaletteSurfaceTokens(pair),
      ...buildPaletteTokens(pair, mode),
    })) {
      el.style.setProperty(name, value)
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
      el.style.getPropertyValue(`--theme-${mode}-canvas`))
  }

  function setPalette(id: string) {
    if (!isPaletteId(id)) return
    if (id === 'custom' && !customPalette.value) {
      customPalette.value = clonePalettePair(resolvePalettePair(paletteId.value, null))
    }
    paletteId.value = id
    applyPalette()
  }

  function setCustomColor(mode: PaletteMode, key: PaletteColorKey, color: string) {
    const normalized = normalizeHexColor(color)
    if (!normalized) return
    const current = customPalette.value ?? clonePalettePair(resolvePalettePair(paletteId.value, null))
    customPalette.value = {
      ...current,
      [mode]: { ...current[mode], [key]: normalized },
    }
    paletteId.value = 'custom'
    applyPalette()
  }

  function resetPalette() {
    paletteId.value = DEFAULT_PALETTE_ID
    customPalette.value = null
    applyPalette()
  }

// ========== 字体大小 ==========
  function applyFontSize(size: string) {
    const map: Record<string, string> = { small: '13px', medium: '14px', large: '15px' }
    document.documentElement.style.fontSize = map[size] || '14px'
  }

// ========== 圆角 ==========
  function applyBorderRadius(val: number) {
    const el = document.documentElement
    const safeValue = Math.min(8, Math.max(0, val))
    el.style.setProperty('--radius-sm', `${Math.round(safeValue * 0.5)}px`)
    el.style.setProperty('--radius-md', `${safeValue}px`)
    el.style.setProperty('--radius-lg', `${safeValue}px`)
  }

// ========== 开关 ==========
  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  function toggleTheme() {
    const next = isDark.value ? 'light' : 'dark'
    setTheme(next)
  }

// ========== 持久化 ==========
  function persist() {
    savePreferences({
      theme: theme.value,
      paletteId: paletteId.value,
      customPalette: customPalette.value,
      fontSize: fontSize.value,
      density: density.value,
      borderRadius: borderRadius.value,
      sidebarCollapsed: sidebarCollapsed.value,
      showTagsView: showTagsView.value,
      showBreadcrumb: showBreadcrumb.value,
      showLogo: showLogo.value,
      contentFullWidth: contentFullWidth.value,
      enableAnimation: enableAnimation.value,
      animationType: animationType.value,
      showWatermark: showWatermark.value,
      showFooter: showFooter.value,
      enterToConfirm: enterToConfirm.value,
    })
  }

// 监听所有偏好设置并在变化时持久化
  watch(
    [theme, paletteId, customPalette, fontSize, density, borderRadius, sidebarCollapsed, showTagsView,
     showBreadcrumb, showLogo, contentFullWidth, enableAnimation, animationType,
     showWatermark, showFooter, enterToConfirm],
    persist,
    { deep: true }
  )

// 初始化时应用设置
  applyTheme()
  applyFontSize(fontSize.value)
  applyBorderRadius(borderRadius.value)

  watch(fontSize, applyFontSize)
  watch(borderRadius, applyBorderRadius)
  watch(density, value => { document.documentElement.dataset.density = value }, { immediate: true })
  watch(enableAnimation, value => { document.documentElement.dataset.motion = value ? 'full' : 'reduced' }, { immediate: true })

// ========== 重置 ==========
  function resetPreferences() {
    theme.value = defaults.theme
    paletteId.value = defaults.paletteId
    customPalette.value = defaults.customPalette
    fontSize.value = defaults.fontSize
    density.value = defaults.density
    borderRadius.value = defaults.borderRadius
    sidebarCollapsed.value = defaults.sidebarCollapsed
    showTagsView.value = defaults.showTagsView
    showBreadcrumb.value = defaults.showBreadcrumb
    showLogo.value = defaults.showLogo
    contentFullWidth.value = defaults.contentFullWidth
    enableAnimation.value = defaults.enableAnimation
    animationType.value = defaults.animationType
    showWatermark.value = defaults.showWatermark
    showFooter.value = defaults.showFooter
    enterToConfirm.value = defaults.enterToConfirm
    applyTheme()
    applyFontSize(fontSize.value)
    applyBorderRadius(borderRadius.value)
  }

  return {
    sidebarCollapsed, isDark, theme, paletteId, customPalette, fontSize, density, borderRadius,
    showTagsView, showBreadcrumb, showLogo, contentFullWidth,
    enableAnimation, animationType, showWatermark, showFooter, enterToConfirm, prefDialogVisible,
    toggleSidebar, toggleTheme, setTheme, setPalette, setCustomColor, resetPalette, resetPreferences,
  }
})
