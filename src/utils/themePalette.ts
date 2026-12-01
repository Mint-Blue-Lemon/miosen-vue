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
    name: '石墨晨雾',
    colors: {
      light: { action: '#406476', accent: '#b77d5d', tint: '#91a8b0' },
      dark: { action: '#a8c2cb', accent: '#d5a082', tint: '#748d96' },
    },
  },
  {
    id: 'ocean',
    name: '海岸蓝',
    colors: {
      light: { action: '#265d83', accent: '#6a99a7', tint: '#a6c5d4' },
      dark: { action: '#93c3d9', accent: '#9bbfca', tint: '#658fa2' },
    },
  },
  {
    id: 'forest',
    name: '松林绿',
    colors: {
      light: { action: '#2f654f', accent: '#809777', tint: '#b0c7b7' },
      dark: { action: '#9bc9ae', accent: '#afc79a', tint: '#719884' },
    },
  },
  {
    id: 'iris',
    name: '鸢尾灰',
    colors: {
      light: { action: '#5e5e86', accent: '#9a85aa', tint: '#c2bfd1' },
      dark: { action: '#beb9df', accent: '#c5abd0', tint: '#8e899e' },
    },
  },
  {
    id: 'rose',
    name: '暮光灰',
    colors: {
      light: { action: '#695868', accent: '#a87d87', tint: '#c9bec4' },
      dark: { action: '#c9b5c5', accent: '#d5abb7', tint: '#96868e' },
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
    ? { canvas: '#fafbfb', surface: '#ffffff', sidebar: '#ffffff', muted: '#f8f9fa', selected: '#f1f3f4', border: '#dfe3e5' }
    : { canvas: '#171a1b', surface: '#202425', sidebar: '#202425', muted: '#272c2e', selected: '#2e3436', border: '#3b4244' }
  const weights = mode === 'light'
    ? { canvas: 0.035, surface: 0.005, sidebar: 0.012, muted: 0.025, selected: 0.08, border: 0.04 }
    : { canvas: 0.055, surface: 0.06, sidebar: 0.065, muted: 0.085, selected: 0.10, border: 0.10 }
  return Object.fromEntries(
    (Object.keys(base) as Array<keyof PaletteSurfaces>)
      .map(key => [key, toHex(mix(parseHex(base[key]), tint, weights[key]))]),
  ) as unknown as PaletteSurfaces
}

export function buildPaletteTokens(pair: PalettePair, mode: PaletteMode): Record<string, string> {
  const surfaces = paletteSurfaces(pair[mode], mode)
  const surface = parseHex(surfaces.surface)
  const action = ensureContrast(parseHex(pair[mode].action), surface, 4.5, mode)
  const accent = ensureContrast(parseHex(pair[mode].accent), surface, 3, mode)
  const hover = ensureContrast(mix(action, mode === 'light' ? BLACK : WHITE, 0.12), surface, 4.5, mode)
  const actionHex = toHex(action)
  const hoverHex = toHex(hover)
  const actionText = contrastRatio(actionHex, '#ffffff') >= contrastRatio(actionHex, toHex(DARK_TEXT))
    ? '#ffffff'
    : toHex(DARK_TEXT)
  const backgroundMix = mode === 'light' ? WHITE : parseHex(surfaces.surface)
  const tokens: Record<string, string> = {
    '--brand-accent': toHex(accent),
    '--brand-surface-soft': toHex(mix(backgroundMix, accent, mode === 'light' ? 0.09 : 0.16)),
    '--brand-text-accent': actionHex,
    '--brand-text-hover': hoverHex,
    '--admin-action-bg': actionHex,
    '--admin-action-hover': hoverHex,
    '--admin-action-text': actionText,
    '--el-color-primary': actionHex,
    '--el-color-primary-dark-2': hoverHex,
    '--sidebar-focus-color': actionHex,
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
