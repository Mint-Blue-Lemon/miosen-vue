export type PaletteMode = 'light' | 'dark'
export type PaletteColorKey = 'action' | 'accent' | 'tint'

export interface PaletteColors {
  action: string
  accent: string
  tint: string
}

export interface PalettePair {
  light: PaletteColors
  dark: PaletteColors
}

export interface PalettePreset {
  id: string
  name: string
  colors: PalettePair
}

export const DEFAULT_PALETTE_ID = 'graphite'

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: 'graphite',
    name: '晴空蓝',
    colors: {
      light: { action: '#3564d4', accent: '#309181', tint: '#b6c9ed' },
      dark: { action: '#3e6cce', accent: '#68bdab', tint: '#8593ad' },
    },
  },
  {
    id: 'ocean',
    name: '湖水青',
    colors: {
      light: { action: '#087a91', accent: '#6c7bc4', tint: '#add6dd' },
      dark: { action: '#208194', accent: '#acace1', tint: '#849fa5' },
    },
  },
  {
    id: 'forest',
    name: '松林绿',
    colors: {
      light: { action: '#247758', accent: '#587fa9', tint: '#b6d6c8' },
      dark: { action: '#2c8063', accent: '#91b0d6', tint: '#8b9f96' },
    },
  },
  {
    id: 'iris',
    name: '柔雾紫',
    colors: {
      light: { action: '#7952b3', accent: '#4c938c', tint: '#ccc0e1' },
      dark: { action: '#8660bc', accent: '#85bdb5', tint: '#9d94ac' },
    },
  },
  {
    id: 'rose',
    name: '月季红',
    colors: {
      light: { action: '#b34f70', accent: '#647fac', tint: '#e0bfcb' },
      dark: { action: '#b75878', accent: '#9fb5d4', tint: '#ac929d' },
    },
  },
  {
    id: 'zinc',
    name: '极简灰',
    colors: {
      light: { action: '#42454d', accent: '#607ea7', tint: '#c5c5c8' },
      dark: { action: '#d0d2d8', accent: '#9cb4d5', tint: '#98989e' },
    },
  },
]

interface Rgb { r: number; g: number; b: number }

const WHITE: Rgb = { r: 255, g: 255, b: 255 }
const BLACK: Rgb = { r: 0, g: 0, b: 0 }
const DARK_TEXT: Rgb = { r: 16, g: 19, b: 20 }

export function isPaletteId(value: unknown): value is string {
  return value === 'custom' || PALETTE_PRESETS.some(preset => preset.id === value)
}

export function normalizeHexColor(value: unknown): string | null {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
    ? value.toLowerCase()
    : null
}

export function sanitizePalettePair(value: unknown): PalettePair | null {
  if (!value || typeof value !== 'object') return null
  const pair = value as Record<string, unknown>
  const result = {} as PalettePair
  for (const mode of ['light', 'dark'] as const) {
    const raw = pair[mode]
    if (!raw || typeof raw !== 'object') return null
    const colors = raw as Record<string, unknown>
    const action = normalizeHexColor(colors.action)
    const accent = normalizeHexColor(colors.accent)
    const tint = normalizeHexColor(colors.tint)
    if (!action || !accent || !tint) return null
    result[mode] = { action, accent, tint }
  }
  return result
}

export function resolvePalettePair(id: string, custom: PalettePair | null): PalettePair {
  return id === 'custom' && custom
    ? custom
    : (PALETTE_PRESETS.find(preset => preset.id === id) ?? PALETTE_PRESETS[0]!).colors
}

export function clonePalettePair(pair: PalettePair): PalettePair {
  return { light: { ...pair.light }, dark: { ...pair.dark } }
}

function parseHex(value: string): Rgb {
  return {
    r: parseInt(value.slice(1, 3), 16),
    g: parseInt(value.slice(3, 5), 16),
    b: parseInt(value.slice(5, 7), 16),
  }
}

function toHex(color: Rgb): string {
  return `#${[color.r, color.g, color.b].map(value => value.toString(16).padStart(2, '0')).join('')}`
}

function mix(a: Rgb, b: Rgb, weight: number): Rgb {
  return {
    r: Math.round(a.r + (b.r - a.r) * weight),
    g: Math.round(a.g + (b.g - a.g) * weight),
    b: Math.round(a.b + (b.b - a.b) * weight),
  }
}

export function contrastRatio(foreground: string, background: string): number {
  function luminance(color: Rgb): number {
    const values = [color.r, color.g, color.b].map(channel => {
      const normalized = channel / 255
      return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4
    })
    return values[0]! * 0.2126 + values[1]! * 0.7152 + values[2]! * 0.0722
  }
  const values = [luminance(parseHex(foreground)), luminance(parseHex(background))].sort((a, b) => b - a)
  return (values[0]! + 0.05) / (values[1]! + 0.05)
}

function ensureContrast(color: Rgb, surface: Rgb, minRatio: number, mode: PaletteMode): Rgb {
  const target = mode === 'light' ? BLACK : WHITE
  const surfaceHex = toHex(surface)
  for (let step = 0; step <= 100; step++) {
    const candidate = mix(color, target, step / 100)
    if (contrastRatio(toHex(candidate), surfaceHex) >= minRatio) return candidate
  }
  return target
}

export interface PaletteSurfaces {
  canvas: string
  surface: string
  sidebar: string
  muted: string
  selected: string
  border: string
}

export function paletteSurfaces(colors: PaletteColors, mode: PaletteMode): PaletteSurfaces {
  const tint = parseHex(colors.tint)
  const base = mode === 'light'
    ? { canvas: '#f8f9fb', surface: '#ffffff', sidebar: '#fcfcfd', muted: '#f5f6f8', selected: '#ffffff', border: '#e2e4e9' }
    : { canvas: '#161719', surface: '#202124', sidebar: '#1b1c1f', muted: '#27282c', selected: '#202124', border: '#383a40' }
  const weights = mode === 'light'
    ? { canvas: 0.018, surface: 0, sidebar: 0.01, muted: 0.012, selected: 0, border: 0.015 }
    : { canvas: 0.012, surface: 0.012, sidebar: 0.012, muted: 0.018, selected: 0, border: 0.018 }
  return Object.fromEntries(
    (Object.keys(base) as Array<keyof PaletteSurfaces>)
      .map(key => [key, toHex(key === 'selected'
        ? mix(parseHex(base[key]), parseHex(colors.action), mode === 'light' ? 0.075 : 0.17)
        : mix(parseHex(base[key]), tint, weights[key]))]),
  ) as unknown as PaletteSurfaces
}

export function buildPaletteTokens(pair: PalettePair, mode: PaletteMode): Record<string, string> {
  const surfaces = paletteSurfaces(pair[mode], mode)
  const surface = parseHex(surfaces.surface)
  // 实心控件与文字分别校正，避免暗色链接的亮色直接铺满按钮。
  const textSurface = parseHex([surfaces.surface, surfaces.canvas, surfaces.sidebar, surfaces.muted, surfaces.selected].sort((a, b) =>
    mode === 'light' ? contrastRatio(a, '#000000') - contrastRatio(b, '#000000')
      : contrastRatio(b, '#000000') - contrastRatio(a, '#000000'))[0]!)
  const candidate = ensureContrast(parseHex(pair[mode].action), surface, 3, mode)
  const actionText = contrastRatio(toHex(candidate), '#ffffff') >= contrastRatio(toHex(candidate), toHex(DARK_TEXT))
    ? '#ffffff' : toHex(DARK_TEXT)
  const action = ensureContrast(candidate, parseHex(actionText), 4.5, actionText === '#ffffff' ? 'light' : 'dark')
  const text = ensureContrast(parseHex(pair[mode].action), textSurface, 4.8, mode)
  const accent = ensureContrast(parseHex(pair[mode].accent), surface, 3, mode)
  const hover = ensureContrast(mix(action, mode === 'light' ? BLACK : WHITE, 0.08), surface, 3, mode)
  const textHover = ensureContrast(mix(text, mode === 'light' ? BLACK : WHITE, 0.12), textSurface, 4.8, mode)
  const actionHex = toHex(action)
  const hoverHex = toHex(ensureContrast(hover, parseHex(actionText), 4.5, actionText === '#ffffff' ? 'light' : 'dark'))
  const backgroundMix = mode === 'light' ? WHITE : parseHex(surfaces.surface)
  const tokens: Record<string, string> = {
    '--brand-accent': toHex(accent),
    '--brand-surface-soft': toHex(mix(backgroundMix, accent, mode === 'light' ? 0.09 : 0.16)),
    '--brand-text-accent': toHex(text),
    '--brand-text-hover': toHex(textHover),
    '--admin-action-bg': actionHex,
    '--admin-action-hover': hoverHex,
    '--admin-action-text': actionText,
    '--admin-action-hover-text': actionText,
    '--action-soft-bg': surfaces.selected,
    '--action-soft-hover-bg': toHex(mix(parseHex(surfaces.selected), action, 0.04)),
    '--el-color-primary': toHex(text),
    '--el-color-primary-dark-2': toHex(textHover),
    '--sidebar-focus-color': toHex(text),
    '--focus-ring': `0 0 0 3px rgb(${action.r} ${action.g} ${action.b} / ${mode === 'light' ? '22%' : '28%'})`,
  }
  for (const step of [3, 5, 7, 8, 9]) {
    tokens[`--el-color-primary-light-${step}`] = toHex(mix(action, surface, step / 10))
  }
  return tokens
}

export function buildPaletteSurfaceTokens(pair: PalettePair): Record<string, string> {
  const result: Record<string, string> = {}
  for (const mode of ['light', 'dark'] as const) {
    const surfaces = paletteSurfaces(pair[mode], mode)
    for (const [key, value] of Object.entries(surfaces)) {
      result[`--theme-${mode}-${key}`] = value
    }
  }
  return result
}
